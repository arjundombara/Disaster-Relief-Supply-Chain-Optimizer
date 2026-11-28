import React, { useState, useEffect, useCallback } from 'react';
import {
  Package,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  Play,
  Flag,
  Navigation,
  RefreshCw,
  BellRing,
  AlertTriangle,
  SlidersHorizontal,
  ExternalLink,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import ReliefMap from './ReliefMap';
import {
  SUPPLY_TYPES,
  getStatusBadgeStyle,
  getPriorityBadgeStyle,
  formatDateTime,
  openExternalNavigation,
  getOsmNavigationUrl,
} from '../utils/orderUtils';

export default function MyOrdersSection({
  currentUser,
  showAlert,
  onOrdersCountChange,
}) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [actionOrderId, setActionOrderId] = useState(null);

  // Reject modal state
  const [rejectModalOrder, setRejectModalOrder] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  // Progress update inline state keyed by order id
  const [progressDrafts, setProgressDrafts] = useState({});

  const isWorker = currentUser?.role === 'WORKER';

  const fetchMyOrders = useCallback(
    async (silent = false) => {
      if (!isWorker) return;
      if (!silent) setLoading(true);
      try {
        const data = await api.getMyOrders();
        const list = Array.isArray(data) ? data : [];
        setOrders(list);
        if (onOrdersCountChange) {
          onOrdersCountChange(
            list.filter((o) => ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(o.status)).length
          );
        }
        setSelectedOrder((prev) => {
          if (prev) {
            const updated = list.find((o) => o.id === prev.id);
            if (updated) return updated;
          }
          return list[0] || null;
        });
        setProgressDrafts((prev) => {
          const next = { ...prev };
          list.forEach((o) => {
            if (!next[o.id]) {
              next[o.id] = {
                percent: o.progressPercent ?? 0,
                notes: o.progressNote || '',
              };
            }
          });
          return next;
        });
      } catch (err) {
        if (!silent && showAlert) {
          showAlert(err.message || 'Failed to load assigned orders', 'danger');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isWorker, onOrdersCountChange, showAlert]
  );

  useEffect(() => {
    fetchMyOrders(false);
    const interval = setInterval(() => fetchMyOrders(true), 8000);
    return () => clearInterval(interval);
  }, [fetchMyOrders]);

  const handleOrderAction = async (orderId, actionFn, successMsg, payload = {}) => {
    setActionOrderId(orderId);
    try {
      const updated = await actionFn(orderId, payload);
      if (showAlert) showAlert(successMsg, 'success');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setSelectedOrder((prev) => (prev && prev.id === orderId ? updated : prev));
      setProgressDrafts((prev) => ({
        ...prev,
        [orderId]: {
          percent: updated.progressPercent ?? 0,
          notes: updated.progressNote || '',
        },
      }));
      await fetchMyOrders(true);
    } catch (err) {
      if (showAlert) showAlert(err.message || 'Failed to update order', 'danger');
    } finally {
      setActionOrderId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectModalOrder) return;
    await handleOrderAction(
      rejectModalOrder.id,
      api.rejectOrder,
      `Order ${rejectModalOrder.orderCode} rejected. Admin has been notified.`,
      { reason: rejectReason.trim() }
    );
    setRejectModalOrder(null);
    setRejectReason('');
  };

  const pendingOrders = orders.filter((o) => o.status === 'PENDING');
  const filteredOrders = orders.filter((o) => {
    if (statusFilter === 'ALL') return true;
    return o.status === statusFilter;
  });

  if (!isWorker) {
    return (
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header">
          <div className="card-title">
            <Package size={18} color="#38bdf8" />
            <span>My Orders (Worker View)</span>
          </div>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
          Sign in with a Field Worker account to view and manage personal Admin-assigned orders.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="My Orders" style={{ marginBottom: '24px' }}>
      {/* New Order Notification Banner */}
      {pendingOrders.length > 0 && (
        <div
          className="alert-banner alert-warning"
          style={{
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            borderLeft: '4px solid #f59e0b',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BellRing size={18} color="#fbbf24" />
            <span>
              <strong>New Order Notification:</strong> You have{' '}
              <strong>{pendingOrders.length}</strong> pending order
              {pendingOrders.length > 1 ? 's' : ''} from Admin awaiting your acceptance.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setStatusFilter('PENDING')}
          >
            View Pending Orders
          </button>
        </div>
      )}

      {/* Section Header */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div className="card-title">
            <Package size={20} color="#38bdf8" />
            <span>My Orders</span>
            <span className="nav-badge">{orders.length}</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <div className="role-pill" style={{ flexWrap: 'wrap' }}>
              {['ALL', 'PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`role-btn ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fetchMyOrders(false)}
              disabled={loading}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Two-column responsive layout: Order Cards + Assigned Location Map */}
        <div className="worker-orders-grid">
          {/* Left: Orders List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {filteredOrders.length === 0 ? (
              <div
                style={{
                  padding: '36px 20px',
                  textAlign: 'center',
                  background: '#0f172a',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <CheckCircle2 size={32} color="#10b981" style={{ margin: '0 auto 10px' }} />
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#f8fafc' }}>
                  No orders in this category
                </div>
                <div style={{ fontSize: '12px', marginTop: '4px' }}>
                  Orders assigned to your account by Admin will appear here automatically.
                </div>
              </div>
            ) : (
              filteredOrders.map((order) => {
                const stStyle = getStatusBadgeStyle(order.status);
                const prStyle = getPriorityBadgeStyle(order.priority);
                const isSelected = selectedOrder?.id === order.id;
                const isBusy = actionOrderId === order.id;
                const draft = progressDrafts[order.id] || {
                  percent: order.progressPercent ?? 0,
                  notes: order.progressNote || '',
                };

                return (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    style={{
                      background: isSelected ? '#172542' : '#0f172a',
                      border: isSelected ? '1px solid #38bdf8' : '1px solid var(--border-subtle)',
                      borderRadius: '10px',
                      padding: '16px',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease',
                    }}
                  >
                    {/* Card Top Row */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '10px',
                        flexWrap: 'wrap',
                        marginBottom: '10px',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span className="mono-cell" style={{ fontWeight: 700, color: '#38bdf8', fontSize: '13px' }}>
                            {order.orderCode || `ORD-${order.id}`}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>ID #{order.id}</span>
                          <span
                            className="badge"
                            style={{ background: stStyle.bg, color: stStyle.color, border: stStyle.border }}
                          >
                            {stStyle.label}
                          </span>
                          <span
                            className="badge"
                            style={{ background: prStyle.bg, color: prStyle.color, border: prStyle.border }}
                          >
                            {prStyle.label}
                          </span>
                        </div>
                        <h4 style={{ margin: '6px 0 0', fontSize: '15px', color: '#f8fafc' }}>
                          {order.title}
                        </h4>
                      </div>

                      <div style={{ fontSize: '11.5px', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Clock size={13} />
                        <span>Deadline: {formatDateTime(order.deadline)}</span>
                      </div>
                    </div>

                    {/* Disaster & Distribution Point Details */}
                    <div
                      style={{
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        marginBottom: '10px',
                        fontSize: '12.5px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#f87171', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <MapPin size={14} />
                            <span>
                              {order.distributionPointName} ({order.distributionPointCode})
                            </span>
                          </div>
                          <div style={{ color: '#94a3b8', fontSize: '11.5px', marginTop: '2px' }}>
                            {order.distributionPointAddress || 'Disaster-affected distribution point'}
                          </div>
                          {order.disasterName && (
                            <div style={{ color: '#fb923c', fontSize: '11.5px', marginTop: '2px' }}>
                              Disaster Event: {order.disasterName}
                              {order.disasterLocation ? ` (${order.disasterLocation})` : ''}
                            </div>
                          )}
                        </div>

                        {order.distributionPointLatitude != null && order.distributionPointLongitude != null && (
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order);
                              openExternalNavigation(
                                order.distributionPointLatitude,
                                order.distributionPointLongitude
                              );
                            }}
                          >
                            <Navigation size={13} />
                            <span>Navigate to Location</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Required Supplies */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                      {Object.entries(order.supplies || {}).map(([type, qty]) => {
                        const meta = SUPPLY_TYPES.find((s) => s.key === type);
                        return (
                          <span
                            key={type}
                            style={{
                              background: 'rgba(56, 189, 248, 0.1)',
                              border: '1px solid rgba(56, 189, 248, 0.25)',
                              borderRadius: '6px',
                              padding: '4px 9px',
                              fontSize: '12px',
                              color: '#e0f2fe',
                            }}
                          >
                            <strong>{meta?.label || type}:</strong> {qty} {meta?.unit || 'units'}
                          </span>
                        );
                      })}
                    </div>

                    {/* Admin Instructions */}
                    {order.instructions && (
                      <div
                        style={{
                          background: 'rgba(56, 189, 248, 0.08)',
                          borderLeft: '3px solid #38bdf8',
                          padding: '8px 12px',
                          fontSize: '12px',
                          color: '#cbd5e1',
                          marginBottom: '10px',
                          borderRadius: '0 6px 6px 0',
                        }}
                      >
                        <strong>Admin Instructions:</strong> {order.instructions}
                      </div>
                    )}

                    {/* Progress Bar & Update Progress Controls (when IN_PROGRESS) */}
                    {(order.status === 'IN_PROGRESS' || order.status === 'COMPLETED') && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          background: '#131d33',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          padding: '10px 12px',
                          marginBottom: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', marginBottom: '6px' }}>
                          <span style={{ color: '#cbd5e1', fontWeight: 600 }}>Order Execution Progress</span>
                          <span style={{ color: '#38bdf8', fontWeight: 700 }}>{order.progressPercent || 0}%</span>
                        </div>
                        <div className="progress-bar-bg" style={{ marginBottom: order.status === 'IN_PROGRESS' ? '10px' : '0' }}>
                          <div
                            className={`progress-bar-fill ${order.status === 'COMPLETED' ? 'fill-emerald' : 'fill-blue'}`}
                            style={{ width: `${order.progressPercent || 0}%` }}
                          />
                        </div>

                        {order.status === 'IN_PROGRESS' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                              <SlidersHorizontal size={13} color="#38bdf8" />
                              <input
                                type="range"
                                min="5"
                                max="99"
                                value={draft.percent}
                                onChange={(e) =>
                                  setProgressDrafts((prev) => ({
                                    ...prev,
                                    [order.id]: { ...draft, percent: Number(e.target.value) },
                                  }))
                                }
                                style={{ flex: 1, minWidth: '120px' }}
                              />
                              <span className="mono-cell" style={{ fontSize: '12px', color: '#f8fafc', minWidth: '36px' }}>
                                {draft.percent}%
                              </span>
                            </div>

                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="Update progress note (e.g. Loaded supplies, en route)..."
                                value={draft.notes}
                                onChange={(e) =>
                                  setProgressDrafts((prev) => ({
                                    ...prev,
                                    [order.id]: { ...draft, notes: e.target.value },
                                  }))
                                }
                                style={{ flex: 1, minWidth: '180px', padding: '6px 10px', fontSize: '12px' }}
                              />
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={isBusy}
                                onClick={() =>
                                  handleOrderAction(
                                    order.id,
                                    api.updateOrderProgress,
                                    `Order ${order.orderCode} progress updated to ${draft.percent}%.`,
                                    { progressPercent: draft.percent, notes: draft.notes }
                                  )
                                }
                              >
                                Update Progress
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Rejection Reason Display */}
                    {order.status === 'REJECTED' && order.rejectionReason && (
                      <div style={{ fontSize: '12px', color: '#fca5a5', marginBottom: '8px' }}>
                        <strong>Rejection Reason:</strong> {order.rejectionReason}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                        paddingTop: '10px',
                        borderTop: '1px solid rgba(255,255,255,0.06)',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {order.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy}
                              onClick={() =>
                                handleOrderAction(
                                  order.id,
                                  api.acceptOrder,
                                  `Order ${order.orderCode} accepted! Admin has been notified.`
                                )
                              }
                            >
                              <CheckCircle2 size={14} />
                              <span>Accept Order</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectModalOrder(order);
                                setRejectReason('');
                              }}
                            >
                              <XCircle size={14} />
                              <span>Reject Order</span>
                            </button>
                          </>
                        )}

                        {order.status === 'ACCEPTED' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={isBusy}
                            onClick={() =>
                              handleOrderAction(
                                order.id,
                                api.startOrder,
                                `Order ${order.orderCode} started! Admin has been notified.`
                              )
                            }
                          >
                            <Play size={14} />
                            <span>Start Working</span>
                          </button>
                        )}

                        {order.status === 'IN_PROGRESS' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', borderColor: '#10b981' }}
                            disabled={isBusy}
                            onClick={() =>
                              handleOrderAction(
                                order.id,
                                api.completeOrder,
                                `Order ${order.orderCode} marked as COMPLETED! Admin has been notified.`,
                                { notes: draft.notes }
                              )
                            }
                          >
                            <Flag size={14} />
                            <span>Mark Completed</span>
                          </button>
                        )}

                        {order.status === 'COMPLETED' && (
                          <span style={{ fontSize: '12px', color: '#34d399', fontWeight: 600 }}>
                            ✓ Completed {order.completedAt ? `on ${formatDateTime(order.completedAt)}` : ''}
                          </span>
                        )}
                      </div>

                      <span style={{ fontSize: '11px', color: '#64748b' }}>
                        Assigned by: {order.adminName || order.adminUsername || 'Admin'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right: Assigned Destination Map & Location Details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                background: '#0f172a',
                border: '1px solid var(--border-subtle)',
                borderRadius: '10px',
                padding: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: '14px', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <MapPin size={15} color="#38bdf8" />
                    <span>Assigned Location Map</span>
                  </h4>
                  <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                    {selectedOrder
                      ? `${selectedOrder.orderCode} → ${selectedOrder.distributionPointName}`
                      : 'Select an order to inspect destination'}
                  </span>
                </div>

                {selectedOrder?.distributionPointLatitude != null &&
                  selectedOrder?.distributionPointLongitude != null && (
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
                  )}
              </div>

              <div style={{ height: '340px', borderRadius: '8px', overflow: 'hidden' }}>
                <ReliefMap
                  orders={orders}
                  selectedOrder={selectedOrder}
                />
              </div>

              {selectedOrder && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 12px',
                    background: '#141f36',
                    borderRadius: '8px',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#f8fafc' }}>
                    {selectedOrder.distributionPointName} ({selectedOrder.distributionPointCode})
                  </div>
                  <div style={{ color: '#94a3b8' }}>
                    <strong>Address:</strong> {selectedOrder.distributionPointAddress || 'N/A'}
                  </div>
                  {selectedOrder.disasterName && (
                    <div style={{ color: '#fb923c' }}>
                      <strong>Disaster:</strong> {selectedOrder.disasterName}
                    </div>
                  )}
                  <div style={{ color: '#94a3b8' }}>
                    <strong>Affected Population:</strong>{' '}
                    {Number(selectedOrder.affectedPopulation || 0).toLocaleString()} •{' '}
                    <strong>Zone Severity:</strong> {selectedOrder.distributionPointSeverity || 'N/A'}
                  </div>
                  <div style={{ color: '#94a3b8' }}>
                    <strong>Coordinates:</strong> {selectedOrder.distributionPointLatitude},{' '}
                    {selectedOrder.distributionPointLongitude}
                  </div>
                  {selectedOrder.contactPerson && (
                    <div style={{ color: '#94a3b8' }}>
                      <strong>Site Contact:</strong> {selectedOrder.contactPerson}{' '}
                      {selectedOrder.contactPhone ? `(${selectedOrder.contactPhone})` : ''}
                    </div>
                  )}
                  {getOsmNavigationUrl(
                    selectedOrder.distributionPointLatitude,
                    selectedOrder.distributionPointLongitude
                  ) && (
                    <div style={{ marginTop: '4px' }}>
                      <a
                        href={getOsmNavigationUrl(
                          selectedOrder.distributionPointLatitude,
                          selectedOrder.distributionPointLongitude
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#38bdf8', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <ExternalLink size={12} />
                        <span>Open in OpenStreetMap Directions</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reject Reason Modal */}
      {rejectModalOrder && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="#ef4444" />
                <span>Reject Order {rejectModalOrder.orderCode}</span>
              </h3>
              <button className="modal-close" onClick={() => setRejectModalOrder(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmReject}>
              <div className="modal-body">
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                  Please provide an optional reason for rejecting <strong>{rejectModalOrder.title}</strong>. Admin will be notified immediately.
                </p>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Rejection Reason</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="e.g. Vehicle breakdown, assigned to another critical corridor..."
                    maxLength={1000}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRejectModalOrder(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger">
                  Confirm Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

