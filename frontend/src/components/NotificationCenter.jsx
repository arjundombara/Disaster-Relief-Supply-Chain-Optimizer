import React, { useState, useEffect, useRef } from 'react';
import { Bell, Check, CheckCheck, AlertTriangle, Info, AlertCircle, PackageCheck } from 'lucide-react';
import { api, authStorage } from '../services/api';

const isItemRead = (n) => Boolean(n?.isRead ?? n?.read);

const formatNotificationTitle = (item) => {
  if (item?.title) return item.title;
  const type = item?.notificationType || item?.type || '';
  const ref = item?.referenceCode ? ` (${item.referenceCode})` : '';
  switch (type) {
    case 'ORDER_ASSIGNED':
      return `New Order Assigned${ref}`;
    case 'ORDER_ACCEPTED':
      return `Order Accepted${ref}`;
    case 'ORDER_REJECTED':
      return `Order Rejected${ref}`;
    case 'ORDER_STARTED':
      return `Order In Progress${ref}`;
    case 'ORDER_COMPLETED':
      return `Order Completed${ref}`;
    case 'REPORT_SUBMITTED':
      return `Delivery Report Submitted${ref}`;
    case 'REPORT_APPROVED':
      return `Delivery Report Approved${ref}`;
    default:
      return type ? `${type.replace(/_/g, ' ')}${ref}` : 'System Alert';
  }
};

export default function NotificationCenter({ onNotificationClick, currentUser }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const fetchNotifications = async () => {
    if (!authStorage.getToken()) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await api.getNotifications(false);
      const list = Array.isArray(data) ? data : [];
      setNotifications(list);
      setUnreadCount(list.filter((n) => !isItemRead(n)).length);
    } catch (err) {
      // ignore if unauthenticated or offline
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 8000);
    return () => clearInterval(interval);
  }, [currentUser?.username]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = async (id, e) => {
    e.stopPropagation();
    try {
      await api.markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark read', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all read', err);
    }
  };

  const getIcon = (item) => {
    const type = item?.notificationType || item?.type || '';
    switch (type) {
      case 'URGENT':
      case 'ORDER_REJECTED':
        return <AlertTriangle size={15} color="#ef4444" />;
      case 'WARNING':
      case 'ORDER_ASSIGNED':
        return <PackageCheck size={15} color="#f59e0b" />;
      case 'SUCCESS':
      case 'ORDER_ACCEPTED':
      case 'ORDER_COMPLETED':
      case 'REPORT_APPROVED':
        return <Check size={15} color="#10b981" />;
      case 'ORDER_STARTED':
        return <AlertCircle size={15} color="#38bdf8" />;
      default:
        return <Info size={15} color="#38bdf8" />;
    }
  };

  return (
    <div className="relative inline-block" ref={dropdownRef} style={{ position: 'relative' }}>
      <button
        className="btn btn-secondary btn-sm"
        onClick={() => setIsOpen(!isOpen)}
        style={{ position: 'relative', padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '6px' }}
        title="Notifications & Directives"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-5px',
              right: '-5px',
              backgroundColor: '#ef4444',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 'bold',
              borderRadius: '9999px',
              padding: '1px 6px',
              lineHeight: '1.2',
            }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: '38px',
            width: '360px',
            maxHeight: '440px',
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '8px',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
            zIndex: 1000,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '10px 14px',
              borderBottom: '1px solid #334155',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#0f172a',
            }}
          >
            <span style={{ fontWeight: '600', fontSize: '13px', color: '#f8fafc' }}>
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#38bdf8',
                  fontSize: '11px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <CheckCheck size={13} />
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div style={{ overflowY: 'auto', flex: 1, maxHeight: '360px' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '12px' }}>
                No notifications received
              </div>
            ) : (
              notifications.map((item) => {
                const read = isItemRead(item);
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!read) handleMarkAsRead(item.id, { stopPropagation: () => {} });
                      if (onNotificationClick) onNotificationClick(item);
                      setIsOpen(false);
                    }}
                    style={{
                      padding: '10px 14px',
                      borderBottom: '1px solid #1e293b',
                      backgroundColor: read ? 'transparent' : 'rgba(56, 189, 248, 0.08)',
                      cursor: 'pointer',
                      display: 'flex',
                      gap: '10px',
                      alignItems: 'flex-start',
                      transition: 'background 0.2s',
                    }}
                  >
                    <div style={{ marginTop: '2px' }}>{getIcon(item)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: read ? '500' : '700',
                            color: read ? '#cbd5e1' : '#f8fafc',
                          }}
                        >
                          {formatNotificationTitle(item)}
                        </span>
                        <span style={{ fontSize: '10px', color: '#64748b', marginLeft: '6px' }}>
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : ''}
                        </span>
                      </div>
                      <p
                        style={{
                          margin: '3px 0 0',
                          fontSize: '11px',
                          color: '#94a3b8',
                          lineHeight: '1.4',
                          wordBreak: 'break-word',
                        }}
                      >
                        {item.message}
                      </p>
                    </div>
                    {!read && (
                      <button
                        onClick={(e) => handleMarkAsRead(item.id, e)}
                        title="Mark as read"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          padding: '2px',
                        }}
                      >
                        <Check size={14} />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
