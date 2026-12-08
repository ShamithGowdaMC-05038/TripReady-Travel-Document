import type { DocumentStatus, ExpiryAlertTier, ReadinessLabel, TripStatus } from '../types';

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatInputDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dateStr);
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getDocumentStatusTone(
  status: DocumentStatus,
  alertTier?: ExpiryAlertTier
): {
  textClass: string;
  label: string;
} {
  if (status === 'Expired' || alertTier === 'expired') {
    return { textClass: 'text-red-700 font-semibold', label: 'Expired' };
  }
  if (alertTier === 'within_7_days') {
    return { textClass: 'text-red-600 font-semibold', label: 'Expiring ≤7d' };
  }
  if (status === 'Expiring Soon' || alertTier === 'within_30_days') {
    return { textClass: 'text-orange-700 font-semibold', label: 'Expiring Soon' };
  }
  if (alertTier === 'within_60_days') {
    return { textClass: 'text-amber-700 font-medium', label: 'Expiring ≤60d' };
  }
  if (status === 'Missing' || alertTier === 'missing') {
    return { textClass: 'text-red-700 font-semibold', label: 'Missing' };
  }
  if (status === 'Pending Verification') {
    return { textClass: 'text-amber-700 font-medium', label: 'Pending Verification' };
  }
  return { textClass: 'text-emerald-700 font-medium', label: 'Valid' };
}

export function getReadinessColor(score: number): {
  stroke: string;
  textClass: string;
} {
  if (score >= 100) return { stroke: '#16A34A', textClass: 'text-emerald-700' };
  if (score >= 70) return { stroke: '#4D9DE0', textClass: 'text-[#173B67]' };
  if (score >= 40) return { stroke: '#D97706', textClass: 'text-amber-700' };
  return { stroke: '#DC2626', textClass: 'text-red-700' };
}

export function getTripStatusTextClass(status: TripStatus): string {
  switch (status) {
    case 'Ready':
      return 'text-emerald-700 font-medium';
    case 'Preparing':
      return 'text-[#173B67] font-medium';
    case 'Planning':
      return 'text-amber-700 font-medium';
    case 'Completed':
      return 'text-slate-600 font-medium';
    case 'Cancelled':
      return 'text-red-700 font-medium';
    default:
      return 'text-slate-700';
  }
}

export function formatCountdown(days?: number): string {
  if (days === undefined || days === null) return '';
  if (days > 1) return `In ${days} days`;
  if (days === 1) return 'Tomorrow';
  if (days === 0) return 'Departing today';
  return `${Math.abs(days)}d ago`;
}

export function getReadinessLabelTextClass(label: ReadinessLabel): string {
  switch (label) {
    case 'Checklist Complete':
      return 'text-emerald-700';
    case 'Almost Ready':
      return 'text-[#173B67]';
    case 'In Progress':
      return 'text-amber-700';
    default:
      return 'text-red-700';
  }
}
