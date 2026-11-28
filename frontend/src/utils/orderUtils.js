export const SUPPLY_TYPES = [
  { key: 'FOOD', label: 'Food Rations', unit: 'kg' },
  { key: 'WATER', label: 'Potable Water', unit: 'Liters' },
  { key: 'MEDICINE', label: 'Medical Supplies', unit: 'Kits' },
  { key: 'SHELTER', label: 'Emergency Shelters', unit: 'Units' },
];

export const ORDER_PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export const ORDER_STATUSES = ['PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'];

export function getStatusBadgeStyle(status) {
  switch (status) {
    case 'PENDING':
      return {
        label: 'PENDING',
        bg: 'rgba(245, 158, 11, 0.14)',
        color: '#fbbf24',
        border: '1px solid rgba(245, 158, 11, 0.35)',
      };
    case 'ACCEPTED':
      return {
        label: 'ACCEPTED',
        bg: 'rgba(56, 189, 248, 0.14)',
        color: '#38bdf8',
        border: '1px solid rgba(56, 189, 248, 0.35)',
      };
    case 'IN_PROGRESS':
      return {
        label: 'IN PROGRESS',
        bg: 'rgba(99, 102, 241, 0.16)',
        color: '#a5b4fc',
        border: '1px solid rgba(99, 102, 241, 0.4)',
      };
    case 'COMPLETED':
      return {
        label: 'COMPLETED',
        bg: 'rgba(16, 185, 129, 0.14)',
        color: '#34d399',
        border: '1px solid rgba(16, 185, 129, 0.35)',
      };
    case 'REJECTED':
      return {
        label: 'REJECTED',
        bg: 'rgba(239, 68, 68, 0.14)',
        color: '#f87171',
        border: '1px solid rgba(239, 68, 68, 0.35)',
      };
    default:
      return {
        label: status || 'UNKNOWN',
        bg: 'rgba(148, 163, 184, 0.12)',
        color: '#cbd5e1',
        border: '1px solid rgba(148, 163, 184, 0.25)',
      };
  }
}

export function getPriorityBadgeStyle(priority) {
  switch (priority) {
    case 'CRITICAL':
      return {
        label: 'CRITICAL',
        bg: 'rgba(239, 68, 68, 0.16)',
        color: '#f87171',
        border: '1px solid rgba(239, 68, 68, 0.4)',
      };
    case 'HIGH':
      return {
        label: 'HIGH',
        bg: 'rgba(249, 115, 22, 0.16)',
        color: '#fb923c',
        border: '1px solid rgba(249, 115, 22, 0.4)',
      };
    case 'MEDIUM':
      return {
        label: 'MEDIUM',
        bg: 'rgba(245, 158, 11, 0.14)',
        color: '#fbbf24',
        border: '1px solid rgba(245, 158, 11, 0.35)',
      };
    case 'LOW':
    default:
      return {
        label: priority || 'LOW',
        bg: 'rgba(59, 130, 246, 0.14)',
        color: '#93c5fd',
        border: '1px solid rgba(59, 130, 246, 0.35)',
      };
  }
}

export function formatDateTime(value) {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getExternalNavigationUrl(lat, lng) {
  if (lat == null || lng == null || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return null;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function getOsmNavigationUrl(lat, lng) {
  if (lat == null || lng == null || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return null;
  }
  return `https://www.openstreetmap.org/directions?to=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function openExternalNavigation(lat, lng) {
  const url = getExternalNavigationUrl(lat, lng);
  if (url) {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

