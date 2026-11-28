import React, { useState, useEffect, useCallback } from 'react';
import {
  ClipboardList,
  Plus,
  Users,
  MapPin,
  RefreshCw,
  Eye,
  Clock,
  CheckCircle2,
  Truck,
  AlertTriangle,
  Navigation,
  X,
  Send,
  Package,
  Search,
  Radio,
} from 'lucide-react';
import { api } from '../services/api';
import ReliefMap from '../components/ReliefMap';
import {
  SUPPLY_TYPES,
  ORDER_PRIORITIES,
  ORDER_STATUSES,
  getStatusBadgeStyle,
  getPriorityBadgeStyle,
  formatDateTime,
  openExternalNavigation,
} from '../utils/orderUtils';

function getDefaultDeadlineValue() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function WorkerOrdersView({
  currentUser,
  distributionPoints = [],
  depots = [],
  routes = [],
  showAlert,
  onOrdersCountChange,
}) {
  const [orders, setOrders] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [workerFilter, setWorkerFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Create Order form state
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [selectedDpId, setSelectedDpId] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [priority, setPriority] = useState('HIGH');
  const [deadline, setDeadline] = useState(getDefaultDeadlineValue);
  const [selectedSupplies, setSelectedSupplies] = useState({
    FOOD: { enabled: true, quantity: '50' },
    WATER: { enabled: false, quantity: '100' },
    MEDICINE: { enabled: false, quantity: '20' },
    SHELTER: { enabled: false, quantity: '10' },
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const isAdmin = currentUser?.role === 'ADMIN';

  const fetchData = useCallback(
    async (silent = false) => {
      if (!isAdmin) return;
      if (!silent) setLoading(true);
      try {
        const [ordersData, workersData] = await Promise.all([
          api.getOrders().catch(() => []),
          api.getWorkers().catch(() => []),
        ]);
        const orderList = Array.isArray(ordersData) ? ordersData : [];
        const workerList = Array.isArray(workersData) ? workersData : [];
        setOrders(orderList);
        setWorkers(workerList);
        setLastSyncedAt(new Date());
        if (onOrdersCountChange) {
          onOrdersCountChange(orderList.length);
        }
        setSelectedOrder((prev) =>
          prev ? orderList.find((o) => o.id === prev.id) || prev : null
        );
      } catch (err) {
        if (!silent && showAlert) {
          showAlert(err.message || 'Failed to load worker orders', 'danger');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isAdmin, onOrdersCountChange, showAlert]
  );

  useEffect(() => {
    fetchData(false);
    const interval = setInterval(() => fetchData(true), 8000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const approvedWorkers = workers.filter(
    (w) => Boolean(w.active) && (w.approvalStatus || 'APPROVED') === 'APPROVED'
  );

  const openCreateModal = (preselectedWorkerId = '') => {
    setFormError('');
    setSelectedWorkerId(
      preselectedWorkerId
        ? String(preselectedWorkerId)
        : approvedWorkers[0]
          ? String(approvedWorkers[0].id)
          : ''
    );
    setSelectedDpId(distributionPoints[0] ? String(distributionPoints[0].id) : '');
    setTitle('');
    setInstructions('');
    setPriority('HIGH');
    setDeadline(getDefaultDeadlineValue());
    setSelectedSupplies({
      FOOD: { enabled: true, quantity: '50' },
      WATER: { enabled: false, quantity: '100' },
      MEDICINE: { enabled: false, quantity: '20' },
      SHELTER: { enabled: false, quantity: '10' },
    });
    setIsCreateModalOpen(true);
  };

  const handleToggleSupply = (key) => {
    setSelectedSupplies((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled },
    }));
  };

  const handleSupplyQuantityChange = (key, val) => {
    setSelectedSupplies((prev) => ({
      ...prev,
      [key]: { ...prev[key], quantity: val },
    }));
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!selectedWorkerId) {
      setFormError('Please select a registered field worker.');
      return;
    }
    if (!selectedDpId) {
      setFormError('Please select a disaster-affected distribution point.');
      return;
    }
    if (!title.trim()) {
      setFormError('Order title is required.');
      return;
    }
    if (!deadline) {
      setFormError('Deadline date and time are required.');
      return;
    }

    const suppliesPayload = {};
    for (const s of SUPPLY_TYPES) {
      const item = selectedSupplies[s.key];
      if (item?.enabled) {
        const qty = parseFloat(item.quantity);
        if (Number.isNaN(qty) || qty <= 0) {
          setFormError(`Please enter a valid quantity greater than 0 for ${s.label}.`);
          return;
        }
        suppliesPayload[s.key] = qty;
      }
    }

    if (Object.keys(suppliesPayload).length === 0) {
      setFormError('Please select at least one supply type (Food, Water, Medicine, or Shelter).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        workerId: Number(selectedWorkerId),
        distributionPointId: Number(selectedDpId),
        title: title.trim(),
        instructions: instructions.trim(),
        supplies: suppliesPayload,
        priority,
        deadline,
      };
      const created = await api.createOrder(payload);
      if (showAlert) {
        showAlert(
          `Order ${created.orderCode || `#${created.id}`} sent to ${created.workerName || 'worker'}.`,
          'success'
        );
      }
      setIsCreateModalOpen(false);
      await fetchData(false);
    } catch (err) {
      setFormError(err.message || 'Failed to create and send order.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    if (workerFilter !== 'ALL' && String(o.workerId) !== String(workerFilter)) return false;
    if (priorityFilter !== 'ALL' && o.priority !== priorityFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      const hay = `${o.orderCode || ''} ${o.title || ''} ${o.workerName || ''} ${o.distributionPointName || ''} ${o.disasterName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const statusCounts = {
    total: orders.length,
    PENDING: orders.filter((o) => o.status === 'PENDING').length,
    ACCEPTED: orders.filter((o) => o.status === 'ACCEPTED').length,
    IN_PROGRESS: orders.filter((o) => o.status === 'IN_PROGRESS').length,
    COMPLETED: orders.filter((o) => o.status === 'COMPLETED').length,
    REJECTED: orders.filter((o) => o.status === 'REJECTED').length,
  };

  const selectedDpObj = distributionPoints.find((dp) => String(dp.id) === String(selectedDpId));

  if (!isAdmin) {
    return (
      <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
        <AlertTriangle size={36} color="#f59e0b" style={{ margin: '0 auto 12px' }} />
        <h3>Administrator Authorization Required</h3>
        <p style={{ color: 'var(--text-muted)', marginTop: '6px' }}>
          Please sign in with an Administrator account to manage and dispatch worker orders.
        </p>
      </div>
    );
  }

  return (
    <div className="view-container">
      {/* Page Header */}
      <div className="page-header">
        <div className="page-header-title">
          <h2>Worker Orders & Direct Dispatch</h2>
          <p>
            Assign supply orders directly to registered field workers and monitor real-time execution status
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11.5px',
              color: '#34d399',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              padding: '5px 10px',
              borderRadius: '6px',
            }}
          >
            <Radio size={13} />
            <span>
              Live Sync {lastSyncedAt ? `• ${lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}
            </span>
          </span>

          <button className="btn btn-secondary btn-sm" onClick={() => fetchData(false)} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button className="btn btn-primary" onClick={() => openCreateModal('')}>
            <Plus size={16} />
            <span>Create Order</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="kpi-grid">
        <div className="kpi-card cyan">
          <div className="kpi-top">
            <span className="kpi-label">Total Orders</span>
            <div className="kpi-icon-wrap"><ClipboardList size={18} color="#38bdf8" /></div>
          </div>
          <div className="kpi-value">{statusCounts.total}</div>
          <div className="kpi-subtext">All dispatched worker assignments</div>
        </div>

        <div className="kpi-card amber">
          <div className="kpi-top">
            <span className="kpi-label">Pending / Accepted</span>
            <div className="kpi-icon-wrap"><Clock size={18} color="#fbbf24" /></div>
          </div>
          <div className="kpi-value">{statusCounts.PENDING + statusCounts.ACCEPTED}</div>
          <div className="kpi-subtext">
            {statusCounts.PENDING} Pending • {statusCounts.ACCEPTED} Accepted
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">In Progress</span>
            <div className="kpi-icon-wrap"><Truck size={18} color="#818cf8" /></div>
          </div>
          <div className="kpi-value">{statusCounts.IN_PROGRESS}</div>
          <div className="kpi-subtext">Active field deliveries underway</div>
        </div>

        <div className="kpi-card green">
          <div className="kpi-top">
            <span className="kpi-label">Completed</span>
            <div className="kpi-icon-wrap"><CheckCircle2 size={18} color="#34d399" /></div>
          </div>
          <div className="kpi-value">{statusCounts.COMPLETED}</div>
          <div className="kpi-subtext">{statusCounts.REJECTED} Rejected by worker</div>
        </div>
      </div>

      {/* Registered Workers Directory */}
      <div className="card" style={{ marginBottom: '22px' }}>
        <div className="card-header">
          <div className="card-title">
            <Users size={18} color="#38bdf8" />
            <span>Registered Field Workers ({workers.length})</span>
          </div>
          <span className="card-subtitle">Select a worker to filter orders or dispatch a new assignment</span>
        </div>

        {workers.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
            No registered field workers found.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
              gap: '12px',
            }}
          >
            {workers.map((w) => {
              const isApproved = Boolean(w.active) && (w.approvalStatus || 'APPROVED') === 'APPROVED';
              const activeCount = orders.filter(
                (o) =>
                  o.workerId === w.id &&
                  ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(o.status)
              ).length;
              const isFiltered = String(workerFilter) === String(w.id);

              return (
                <div
                  key={w.id}
                  style={{
                    background: isFiltered ? 'rgba(37, 99, 235, 0.14)' : '#0f172a',
                    border: isFiltered ? '1px solid #3b82f6' : '1px solid var(--border-subtle)',
                    borderRadius: '10px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '13.5px', color: '#f8fafc' }}>
                        {w.fullName}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#38bdf8' }}>@{w.username}</div>
                    </div>
                    <span
                      className={`badge ${isApproved ? 'badge-success' : w.approvalStatus === 'REJECTED' ? 'badge-critical' : 'badge-medium'}`}
                    >
                      {!w.active ? 'DISABLED' : w.approvalStatus || 'APPROVED'}
                    </span>
                  </div>

                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    <div>{w.email}</div>
                    {w.phone && <div>{w.phone}</div>}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                      Active orders: <strong style={{ color: '#f8fafc' }}>{activeCount}</strong>
                    </span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setWorkerFilter(isFiltered ? 'ALL' : String(w.id))}
                        style={{ padding: '4px 8px', fontSize: '11px' }}
                      >
                        {isFiltered ? 'All' : 'Filter'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={!isApproved}
                        onClick={() => openCreateModal(w.id)}
                        style={{ padding: '4px 8px', fontSize: '11px', opacity: isApproved ? 1 : 0.45 }}
                        title={isApproved ? `Create order for ${w.fullName}` : 'Worker must be active and approved'}
                      >
                        <Send size={11} />
                        <span>Assign</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Orders Tracking Table */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div className="card-title">
            <Package size={18} color="#38bdf8" />
            <span>Assigned Worker Orders ({filteredOrders.length})</span>
          </div>

          {/* Search and Filters */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
              />
              <input
                type="text"
                className="form-control"
                placeholder="Search order, worker, zone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ paddingLeft: '30px', width: '210px', fontSize: '12px', paddingTop: '6px', paddingBottom: '6px' }}
              />
            </div>

            <select
              className="form-control"
              value={workerFilter}
              onChange={(e) => setWorkerFilter(e.target.value)}
              style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }}
            >
              <option value="ALL">All Workers</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.fullName} (@{w.username})
                </option>
              ))}
            </select>

            <select
              className="form-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }}
            >
              <option value="ALL">All Statuses</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replace('_', ' ')}
                </option>
              ))}
            </select>

            <select
              className="form-control"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }}
            >
              <option value="ALL">All Priorities</option>
              {ORDER_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Title & Supplies</th>
                <th>Assigned Worker</th>
                <th>Destination Point</th>
                <th>Priority</th>
                <th>Deadline</th>
                <th>Status & Progress</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
                    No worker orders match the current filters. Click &quot;Create Order&quot; to assign supplies to a worker.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const stStyle = getStatusBadgeStyle(order.status);
                  const prStyle = getPriorityBadgeStyle(order.priority);
                  const supplyEntries = Object.entries(order.supplies || {});

                  return (
                    <tr key={order.id}>
                      <td className="mono-cell">
                        <div style={{ fontWeight: 700, color: '#38bdf8' }}>
                          {order.orderCode || `ORD-${order.id}`}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>ID #{order.id}</div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600, color: '#f8fafc' }}>{order.title}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                          {supplyEntries.map(([type, qty]) => (
                            <span
                              key={type}
                              style={{
                                fontSize: '10.5px',
                                background: 'rgba(148, 163, 184, 0.12)',
                                border: '1px solid rgba(148, 163, 184, 0.2)',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                color: '#cbd5e1',
                              }}
                            >
                              {type}: {qty}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600 }}>{order.workerName}</div>
                        <div style={{ fontSize: '11px', color: '#38bdf8' }}>@{order.workerUsername}</div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600 }}>{order.distributionPointName}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                          {order.distributionPointCode}
                          {order.disasterName ? ` • ${order.disasterName}` : ''}
                        </div>
                      </td>

                      <td>
                        <span
                          className="badge"
                          style={{ background: prStyle.bg, color: prStyle.color, border: prStyle.border }}
                        >
                          {prStyle.label}
                        </span>
                      </td>

                      <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {formatDateTime(order.deadline)}
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', minWidth: '120px' }}>
                          <span
                            className="badge"
                            style={{
                              background: stStyle.bg,
                              color: stStyle.color,
                              border: stStyle.border,
                              width: 'fit-content',
                            }}
                          >
                            {stStyle.label}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <div className="progress-bar-bg" style={{ height: '6px' }}>
                              <div
                                className={`progress-bar-fill ${
                                  order.status === 'COMPLETED'
                                    ? 'fill-emerald'
                                    : order.status === 'REJECTED'
                                      ? 'fill-red'
                                      : 'fill-blue'
                                }`}
                                style={{ width: `${order.progressPercent || 0}%` }}
                              />
                            </div>
                            <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                              {order.progressPercent || 0}%
                            </span>
                          </div>
                        </div>
                      </td>

                      <td style={{ fontSize: '11.5px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatDateTime(order.updatedAt)}
                      </td>

                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setSelectedOrder(order)}
                            title="View order details and map"
                          >
                            <Eye size={13} />
                            <span>Track</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Order Modal */}
      {isCreateModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Create & Assign Worker Order</h3>
              <button className="modal-close" onClick={() => setIsCreateModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateOrder}>
              <div className="modal-body">
                {formError && <div className="alert-banner alert-danger">{formError}</div>}

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Select Registered Worker *</label>
                    <select
                      className="form-control"
                      value={selectedWorkerId}
                      onChange={(e) => setSelectedWorkerId(e.target.value)}
                      required
                    >
                      <option value="">-- Choose Field Worker --</option>
                      {workers.map((w) => {
                        const eligible =
                          Boolean(w.active) && (w.approvalStatus || 'APPROVED') === 'APPROVED';
                        return (
                          <option key={w.id} value={w.id} disabled={!eligible}>
                            {w.fullName} (@{w.username})
                            {!eligible ? ` [${!w.active ? 'DISABLED' : w.approvalStatus}]` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Distribution Point (Disaster Zone) *</label>
                    <select
                      className="form-control"
                      value={selectedDpId}
                      onChange={(e) => setSelectedDpId(e.target.value)}
                      required
                    >
                      <option value="">-- Choose Distribution Point --</option>
                      {distributionPoints.map((dp) => (
                        <option key={dp.id} value={dp.id}>
                          {dp.name} ({dp.code}) — {dp.severity}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedDpObj && (
                  <div
                    style={{
                      background: '#0f172a',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      marginBottom: '16px',
                      fontSize: '12px',
                      color: '#cbd5e1',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span>
                        <MapPin size={13} style={{ display: 'inline', marginRight: '4px', color: '#38bdf8' }} />
                        <strong>{selectedDpObj.address || 'Disaster Zone'}</strong>
                      </span>
                      <span style={{ color: '#94a3b8' }}>
                        Coords: {selectedDpObj.latitude}, {selectedDpObj.longitude}
                      </span>
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '11.5px', color: '#94a3b8' }}>
                      Demand: Food {selectedDpObj.foodDemand || 0} kg • Water {selectedDpObj.waterDemand || 0} L • Medicine{' '}
                      {selectedDpObj.medicineDemand || 0} kits • Shelter {selectedDpObj.shelterDemand || 0} units
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Order Title *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Emergency Coastal Food & Water Resupply"
                    maxLength={200}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Supply Types & Required Quantities *</label>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {SUPPLY_TYPES.map((s) => {
                      const state = selectedSupplies[s.key];
                      return (
                        <div
                          key={s.key}
                          style={{
                            background: state.enabled ? 'rgba(37, 99, 235, 0.12)' : '#0f172a',
                            border: state.enabled
                              ? '1px solid rgba(59, 130, 246, 0.45)'
                              : '1px solid var(--border-subtle)',
                            borderRadius: '8px',
                            padding: '10px 12px',
                          }}
                        >
                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              cursor: 'pointer',
                              fontSize: '12.5px',
                              fontWeight: '600',
                              color: '#f8fafc',
                              marginBottom: state.enabled ? '8px' : '0',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={state.enabled}
                              onChange={() => handleToggleSupply(s.key)}
                            />
                            <span>{s.label}</span>
                          </label>

                          {state.enabled && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <input
                                type="number"
                                min="1"
                                step="any"
                                className="form-control"
                                value={state.quantity}
                                onChange={(e) => handleSupplyQuantityChange(s.key, e.target.value)}
                                placeholder="Quantity"
                                style={{ padding: '6px 8px', fontSize: '12.5px' }}
                                required
                              />
                              <span style={{ fontSize: '11.5px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                {s.unit}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Priority *</label>
                    <select
                      className="form-control"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      required
                    >
                      {ORDER_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Deadline *</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Admin Instructions</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Provide route guidance, handover contacts, safety precautions, or special delivery notes..."
                    maxLength={4000}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <Send size={14} />
                  <span>{submitting ? 'Sending Order...' : 'Send Order to Worker'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Details & Tracking Modal */}
      {selectedOrder && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '760px' }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">
                  Order {selectedOrder.orderCode || `#${selectedOrder.id}`} — {selectedOrder.title}
                </h3>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Created {formatDateTime(selectedOrder.createdAt)} • Last Updated {formatDateTime(selectedOrder.updatedAt)}
                </div>
              </div>
              <button className="modal-close" onClick={() => setSelectedOrder(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Status + Priority */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {(() => {
                    const st = getStatusBadgeStyle(selectedOrder.status);
                    const pr = getPriorityBadgeStyle(selectedOrder.priority);
                    return (
                      <>
                        <span className="badge" style={{ background: st.bg, color: st.color, border: st.border }}>
                          {st.label}
                        </span>
                        <span className="badge" style={{ background: pr.bg, color: pr.color, border: pr.border }}>
                          {pr.label} PRIORITY
                        </span>
                      </>
                    );
                  })()}
                </div>
                <div style={{ fontSize: '12.5px', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={14} />
                  <span>Deadline: {formatDateTime(selectedOrder.deadline)}</span>
                </div>
              </div>

              {/* Worker & Destination Cards */}
              <div className="form-grid-2">
                <div style={{ background: '#0f172a', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '12px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, marginBottom: '4px' }}>ASSIGNED WORKER</div>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: '#f8fafc' }}>{selectedOrder.workerName}</div>
                  <div style={{ fontSize: '12px', color: '#38bdf8' }}>@{selectedOrder.workerUsername}</div>
                  {selectedOrder.workerEmail && <div style={{ fontSize: '11.5px', color: '#94a3b8' }}>{selectedOrder.workerEmail}</div>}
                  {selectedOrder.workerPhone && <div style={{ fontSize: '11.5px', color: '#94a3b8' }}>{selectedOrder.workerPhone}</div>}
                </div>

                <div style={{ background: '#0f172a', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '12px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, marginBottom: '4px' }}>DESTINATION & DISASTER ZONE</div>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: '#f8fafc' }}>
                    {selectedOrder.distributionPointName} ({selectedOrder.distributionPointCode})
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                    {selectedOrder.distributionPointAddress || 'Disaster Zone'}
                  </div>
                  {selectedOrder.disasterName && (
                    <div style={{ fontSize: '11.5px', color: '#f87171', marginTop: '3px' }}>
                      Disaster: {selectedOrder.disasterName}
                    </div>
                  )}
                </div>
              </div>

              {/* Supplies */}
              <div style={{ background: '#0f172a', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, marginBottom: '8px' }}>REQUIRED SUPPLIES</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {Object.entries(selectedOrder.supplies || {}).map(([type, qty]) => {
                    const meta = SUPPLY_TYPES.find((s) => s.key === type);
                    return (
                      <div
                        key={type}
                        style={{
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          padding: '6px 12px',
                          fontSize: '12.5px',
                        }}
                      >
                        <strong style={{ color: '#38bdf8' }}>{meta?.label || type}:</strong>{' '}
                        <span style={{ color: '#f8fafc', fontWeight: 700 }}>
                          {qty} {meta?.unit || 'units'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Instructions & Worker Notes */}
              {selectedOrder.instructions && (
                <div
                  style={{
                    background: 'rgba(56, 189, 248, 0.08)',
                    borderLeft: '3px solid #38bdf8',
                    padding: '10px 14px',
                    borderRadius: '4px',
                    fontSize: '12.5px',
                    color: '#e2e8f0',
                  }}
                >
                  <strong>Admin Instructions:</strong> {selectedOrder.instructions}
                </div>
              )}

              {(selectedOrder.progressNote || selectedOrder.rejectionReason) && (
                <div
                  style={{
                    background: selectedOrder.status === 'REJECTED' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.08)',
                    borderLeft: `3px solid ${selectedOrder.status === 'REJECTED' ? '#ef4444' : '#10b981'}`,
                    padding: '10px 14px',
                    borderRadius: '4px',
                    fontSize: '12.5px',
                    color: '#e2e8f0',
                  }}
                >
                  <strong>{selectedOrder.status === 'REJECTED' ? 'Rejection Reason:' : 'Worker Progress Note:'}</strong>{' '}
                  {selectedOrder.status === 'REJECTED' ? selectedOrder.rejectionReason : selectedOrder.progressNote}
                </div>
              )}

              {/* Map Preview */}
              {selectedOrder.distributionPointLatitude != null && selectedOrder.distributionPointLongitude != null && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1' }}>
                      Assigned Destination Map ({selectedOrder.distributionPointLatitude}, {selectedOrder.distributionPointLongitude})
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        openExternalNavigation(
                          selectedOrder.distributionPointLatitude,
                          selectedOrder.distributionPointLongitude
                        )
                      }
                    >
                      <Navigation size={13} />
                      <span>Navigate to Location</span>
                    </button>
                  </div>
                  <div style={{ height: '260px', borderRadius: '8px', overflow: 'hidden' }}>
                    <ReliefMap
                      depots={depots}
                      distributionPoints={distributionPoints}
                      routes={routes}
                      orders={[selectedOrder]}
                      selectedOrder={selectedOrder}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setSelectedOrder(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

