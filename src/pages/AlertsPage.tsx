import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, Clock, CheckCheck, ExternalLink } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { dashboardApi, extractErrorMessage, notificationsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { DashboardAlertsResponse, NotificationRecord } from '../types';
import { formatDate, formatRelativeTime } from '../utils/format';

export function AlertsPage() {
  const { showToast } = useToast();
  const [alerts, setAlerts] = useState<DashboardAlertsResponse | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const [alertRes, notifRes] = await Promise.all([
        dashboardApi.getAlerts(),
        notificationsApi.list(),
      ]);
      setAlerts(alertRes);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unreadCount);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load document expiry alerts.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      showToast('All notifications marked as read.');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to update notifications.'), 'error');
    }
  };

  const buckets = [
    {
      title: 'Already Expired',
      subtitle: 'Past expiry date — requires immediate replacement',
      colorClass: 'text-red-700',
      icon: AlertCircle,
      items: alerts?.expired || [],
    },
    {
      title: 'Expiring Within 7 Days',
      subtitle: 'Urgent renewal window',
      colorClass: 'text-red-600',
      icon: AlertTriangle,
      items: alerts?.within7Days || [],
    },
    {
      title: 'Expiring Within 30 Days',
      subtitle: 'Short-term warning window',
      colorClass: 'text-orange-700',
      icon: AlertTriangle,
      items: alerts?.within30Days || [],
    },
    {
      title: 'Expiring Within 60 Days',
      subtitle: 'Early planning advisory window',
      colorClass: 'text-amber-700',
      icon: Clock,
      items: alerts?.within60Days || [],
    },
    {
      title: 'Missing Documents',
      subtitle: 'Required documents not yet added or attached',
      colorClass: 'text-red-700',
      icon: AlertCircle,
      items: alerts?.missing || [],
    },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Document Expiry Alerts &amp; Notifications
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Automated backend monitoring across expired, 7-day, 30-day, 60-day, and missing
              document thresholds.
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#173B67] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg self-start sm:self-auto"
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              <span>Mark all read ({unreadCount})</span>
            </button>
          )}
        </div>

        {/* Expiry Monitoring Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {buckets.map((bucket) => {
            const Icon = bucket.icon;
            return (
              <section
                key={bucket.title}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${bucket.colorClass}`} aria-hidden="true" />
                    <div>
                      <h2 className={`font-display text-sm font-semibold ${bucket.colorClass}`}>
                        {bucket.title}
                      </h2>
                      <p className="text-xs text-slate-500">{bucket.subtitle}</p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {bucket.items.length}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {loading ? (
                    <div className="p-4 h-16 animate-pulse bg-slate-50" />
                  ) : bucket.items.length === 0 ? (
                    <p className="px-5 py-6 text-xs text-slate-400">
                      No documents in this category.
                    </p>
                  ) : (
                    bucket.items.map((doc) => (
                      <div
                        key={doc._id}
                        className="px-5 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {doc.documentName}
                          </p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {doc.tripName}
                            {doc.travellerName ? ` · ${doc.travellerName}` : ''}
                            {doc.expiryDate ? ` · Exp ${formatDate(doc.expiryDate)}` : ''}
                          </p>
                        </div>
                        <Link
                          to={`/trips/${doc.tripId}?tab=documents`}
                          className="text-xs font-medium text-[#173B67] hover:underline inline-flex items-center gap-1 shrink-0"
                        >
                          <span>Review</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>

        {/* Notifications Log */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Notification History
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated automatically when documents are retrieved or updated
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n._id}
                  className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !n.isRead ? 'bg-[#F6F8FC]' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                      {!n.isRead && (
                        <span className="text-[11px] font-semibold text-[#173B67]">Unread</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                      {n.tripName ? `${n.tripName} · ` : ''}
                      {n.travellerName ? `${n.travellerName} · ` : ''}
                      {formatRelativeTime(n.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {n.tripId && (
                      <Link
                        to={`/trips/${n.tripId}?tab=documents`}
                        className="text-xs font-semibold text-[#173B67] hover:underline"
                      >
                        Open trip
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n._id)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
