import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  UserPlus,
  FileText,
  CalendarCheck,
  AlertCircle,
  AlertTriangle,
  Clock,
  ArrowRight,
  MapPin,
  Users,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { dashboardApi, extractErrorMessage } from '../services/api';
import type { DashboardAlertsResponse, DashboardStatsResponse, TripRecord } from '../types';
import { ReadinessRing } from '../components/ReadinessRing';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { TripFormModal } from '../components/TripFormModal';
import {
  formatCountdown,
  formatDate,
  formatRelativeTime,
  getReadinessLabelTextClass,
} from '../utils/format';
import SINGAPORE_COVER from '../assets/images/trip_singapore_cover_1796710499310.jpg';

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [statsData, setStatsData] = useState<DashboardStatsResponse | null>(null);
  const [upcomingTrips, setUpcomingTrips] = useState<TripRecord[]>([]);
  const [alerts, setAlerts] = useState<DashboardAlertsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createTripOpen, setCreateTripOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, u, a] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getUpcomingTrips(),
        dashboardApi.getAlerts(),
      ]);
      setStatsData(s);
      setUpcomingTrips(u);
      setAlerts(a);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const firstTripId = upcomingTrips[0]?._id;
  const nonZeroDocBreakdown =
    statsData?.documentStatusBreakdown.filter((item) => item.value > 0) || [];

  return (
    <AppLayout onOpenNewTrip={() => setCreateTripOpen(true)}>
      <div className="space-y-6">
        {/* Welcome Header & Quick Actions */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Welcome back, {user?.name || 'Traveller'}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-1">
              Let&apos;s make sure you&apos;re ready for your next adventure.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCreateTripOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#173B67] bg-[#EBF4FC] hover:bg-[#dcebfa] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create New Trip</span>
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(firstTripId ? `/trips/${firstTripId}?tab=travellers&add=1` : '/trips?new=1')
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4 text-[#173B67]" aria-hidden="true" />
              <span>Add Traveller</span>
            </button>
            <Link
              to="/documents"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4 text-[#173B67]" aria-hidden="true" />
              <span>View Documents</span>
            </Link>
            <Link
              to="/bookings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarCheck className="w-4 h-4 text-[#173B67]" aria-hidden="true" />
              <span>Manage Bookings</span>
            </Link>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-4"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadDashboard}
              className="text-xs font-semibold underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* 4 Statistics Cards */}
        <section
          aria-label="Key travel readiness metrics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse h-[112px]"
              >
                <div className="h-3 w-28 bg-slate-200 rounded mb-4" />
                <div className="h-8 w-16 bg-slate-200 rounded" />
              </div>
            ))
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Total Trips</p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono tabular-nums text-3xl font-semibold text-slate-900">
                    {statsData?.stats.totalTrips ?? 0}
                  </span>
                  <Link
                    to="/trips"
                    className="text-xs font-medium text-[#173B67] hover:underline whitespace-nowrap"
                  >
                    View all
                  </Link>
                </div>
                <p className="mt-2 text-xs text-slate-500">Organized in your workspace</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Upcoming Trips</p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono tabular-nums text-3xl font-semibold text-[#173B67]">
                    {statsData?.stats.upcomingTrips ?? 0}
                  </span>
                  <span className="text-xs text-slate-500">Active itineraries</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">Scheduled departures ahead</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Documents Pending</p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono tabular-nums text-3xl font-semibold text-amber-700">
                    {statsData?.stats.documentsPending ?? 0}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {statsData?.stats.missingDocsCount ?? 0} missing ·{' '}
                    {statsData?.stats.pendingChecklistCount ?? 0} tasks
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">Required checklist &amp; missing files</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Documents Expiring Soon</p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono tabular-nums text-3xl font-semibold text-red-700">
                    {statsData?.stats.documentsExpiringSoon ?? 0}
                  </span>
                  <span className="text-xs text-red-700 font-medium tabular-nums">
                    {statsData?.stats.expiredCount ?? 0} expired
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500 tabular-nums">
                  {statsData?.stats.expiring30Count ?? 0} within 30d ·{' '}
                  {statsData?.stats.expiring60Count ?? 0} within 60d
                </p>
              </div>
            </>
          )}
        </section>

        {/* Main 12-Column Workspace Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 8 Columns: Upcoming Trips + Readiness Analytics */}
          <div className="xl:col-span-8 space-y-6">
            {/* Upcoming Trips Section */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Upcoming Trips
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click any itinerary to manage travellers, documents, checklist items, and
                    bookings.
                  </p>
                </div>
                <Link
                  to="/trips"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#173B67] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>All trips</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {loading ? (
                <div className="p-5 space-y-4">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-28 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : upcomingTrips.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-slate-800">No upcoming trips scheduled</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Create your first trip to automatically generate a tailored document readiness
                    checklist and start monitoring expiry dates.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreateTripOpen(true)}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Create New Trip</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {upcomingTrips.map((trip) => {
                    const isSingapore = trip.destinationCountry
                      .toLowerCase()
                      .includes('singapore');
                    return (
                      <Link
                        key={trip._id}
                        to={`/trips/${trip._id}`}
                        className="block p-5 hover:bg-[#F6F8FC]/80 transition-colors group"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-4 min-w-0">
                            {isSingapore && (
                              <div className="hidden sm:block w-24 h-16 rounded-lg overflow-hidden shrink-0 bg-[#173B67]">
                                <img
                                  src={SINGAPORE_COVER}
                                  alt="Singapore skyline"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                                <span>{trip.travelType}</span>
                                <span aria-hidden="true">·</span>
                                <span>{trip.purpose}</span>
                                {trip.isDemoData && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#173B67] font-medium">
                                      Demonstration Data
                                    </span>
                                  </>
                                )}
                              </div>
                              <h3 className="font-display text-base font-semibold text-slate-900 group-hover:text-[#173B67] transition-colors truncate">
                                {trip.tripName}
                              </h3>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                  {trip.destinationCity}, {trip.destinationCountry}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Calendar
                                    className="w-3.5 h-3.5 text-slate-400"
                                    aria-hidden="true"
                                  />
                                  {formatDate(trip.departureDate)} – {formatDate(trip.returnDate)}
                                </span>
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Users className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                  {trip.travellerCount} traveller
                                  {trip.travellerCount === 1 ? '' : 's'}
                                </span>
                              </div>

                              {/* Flagged warnings row */}
                              {(trip.readiness.expiredDocumentsCount > 0 ||
                                trip.readiness.missingDocumentsCount > 0 ||
                                trip.readiness.missingExpectedBookings.length > 0) && (
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                  {trip.readiness.expiredDocumentsCount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                                      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                      {trip.readiness.expiredDocumentsCount} expired doc
                                      {trip.readiness.expiredDocumentsCount === 1 ? '' : 's'}
                                    </span>
                                  )}
                                  {trip.readiness.missingDocumentsCount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                                      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                      {trip.readiness.missingDocumentsCount} missing doc
                                      {trip.readiness.missingDocumentsCount === 1 ? '' : 's'}
                                    </span>
                                  )}
                                  {trip.readiness.missingExpectedBookings.length > 0 && (
                                    <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                      Missing booking:{' '}
                                      {trip.readiness.missingExpectedBookings.join(', ')}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                            <div className="text-left sm:text-right">
                              <p
                                className={`text-xs font-semibold ${getReadinessLabelTextClass(
                                  trip.readiness.label
                                )}`}
                              >
                                {trip.readiness.label}
                              </p>
                              <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                                {formatCountdown(trip.daysUntilDeparture)}
                              </p>
                            </div>
                            <ReadinessRing score={trip.readiness.score} size={58} strokeWidth={5} />
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Analytics Charts (Recharts) */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Trip Readiness Comparison
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Required checklist completion percentage across trips
                </p>
                <div className="mt-4 h-56">
                  {statsData && statsData.readinessByTrip.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={statsData.readinessByTrip}
                        margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                      >
                        <XAxis
                          dataKey="tripName"
                          interval={0}
                          tickFormatter={(v: string) => (v.length > 15 ? `${v.slice(0, 14)}…` : v)}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={{ stroke: '#E2E8F0' }}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                          unit="%"
                        />
                        <Tooltip
                          formatter={(value: any) => [`${value}%`, 'Readiness']}
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="score" fill="#173B67" radius={[6, 6, 0, 0]} maxBarSize={36} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      Add trips to visualize readiness metrics.
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Document Health Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live backend classification across all tracked travel documents
                </p>
                <div className="mt-4 h-56 flex items-center">
                  {nonZeroDocBreakdown.length > 0 ? (
                    <div className="w-full h-full grid grid-cols-12 items-center gap-2">
                      <div className="col-span-7 h-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={nonZeroDocBreakdown}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={45}
                              outerRadius={72}
                              paddingAngle={2}
                            >
                              {nonZeroDocBreakdown.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                borderRadius: '8px',
                                border: '1px solid #E2E8F0',
                                fontSize: '12px',
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="col-span-5 space-y-2 text-xs">
                        {nonZeroDocBreakdown.map((item) => (
                          <div key={item.name} className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-slate-600 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: item.color }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{item.name}</span>
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {item.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="w-full text-center text-xs text-slate-400">
                      Add documents to see health distribution.
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Right 4 Columns: Document Alerts + Recent Activity */}
          <div className="xl:col-span-4 space-y-6">
            {/* Document Alerts */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Document Alerts
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Dynamically computed expiry &amp; missing flags
                  </p>
                </div>
                <Link
                  to="/alerts"
                  className="text-xs font-semibold text-[#173B67] hover:underline whitespace-nowrap"
                >
                  Open panel
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {loading ? (
                  <div className="p-5 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
                    ))}
                  </div>
                ) : !alerts ||
                  (alerts.expired.length === 0 &&
                    alerts.within30Days.length === 0 &&
                    alerts.within60Days.length === 0 &&
                    alerts.missing.length === 0) ? (
                  <div className="px-5 py-8 text-center text-xs text-slate-500">
                    No expired, expiring, or missing document alerts for active trips.
                  </div>
                ) : (
                  <>
                    {alerts.expired.map((doc) => (
                      <Link
                        key={`exp-${doc._id}`}
                        to={`/trips/${doc.tripId}?tab=documents`}
                        className="flex items-start gap-3 px-5 py-3.5 hover:bg-red-50/40 transition-colors"
                      >
                        <AlertCircle
                          className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {doc.documentName}
                            </p>
                            <span className="text-[11px] font-semibold text-red-700 whitespace-nowrap shrink-0">
                              Expired
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {doc.tripName}
                            {doc.travellerName ? ` · ${doc.travellerName}` : ''}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-red-600 mt-0.5">
                            Expired {formatDate(doc.expiryDate)}
                          </p>
                        </div>
                      </Link>
                    ))}

                    {alerts.within30Days.map((doc) => (
                      <Link
                        key={`30d-${doc._id}`}
                        to={`/trips/${doc.tripId}?tab=documents`}
                        className="flex items-start gap-3 px-5 py-3.5 hover:bg-orange-50/40 transition-colors"
                      >
                        <AlertTriangle
                          className="w-4 h-4 text-orange-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {doc.documentName}
                            </p>
                            <span className="text-[11px] font-semibold text-orange-700 whitespace-nowrap shrink-0 tabular-nums">
                              {doc.daysUntilExpiry}d left
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {doc.tripName}
                            {doc.travellerName ? ` · ${doc.travellerName}` : ''}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-orange-700 mt-0.5">
                            Expires {formatDate(doc.expiryDate)}
                          </p>
                        </div>
                      </Link>
                    ))}

                    {alerts.within60Days.map((doc) => (
                      <Link
                        key={`60d-${doc._id}`}
                        to={`/trips/${doc.tripId}?tab=documents`}
                        className="flex items-start gap-3 px-5 py-3.5 hover:bg-amber-50/40 transition-colors"
                      >
                        <Clock
                          className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {doc.documentName}
                            </p>
                            <span className="text-[11px] font-semibold text-amber-700 whitespace-nowrap shrink-0 tabular-nums">
                              {doc.daysUntilExpiry}d left
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {doc.tripName}
                            {doc.travellerName ? ` · ${doc.travellerName}` : ''}
                          </p>
                        </div>
                      </Link>
                    ))}

                    {alerts.missing.map((doc) => (
                      <Link
                        key={`miss-${doc._id}`}
                        to={`/trips/${doc.tripId}?tab=documents`}
                        className="flex items-start gap-3 px-5 py-3.5 hover:bg-red-50/30 transition-colors"
                      >
                        <AlertCircle
                          className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {doc.documentName}
                            </p>
                            <span className="text-[11px] font-semibold text-red-700 whitespace-nowrap shrink-0">
                              Missing
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {doc.tripName}
                            {doc.travellerName ? ` · ${doc.travellerName}` : ''}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </>
                )}
              </div>
            </section>

            {/* Recent Activity */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Recent Activity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest updates recorded across your trips
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {loading ? (
                  <div className="p-5 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
                    ))}
                  </div>
                ) : !statsData?.recentActivity.length ? (
                  <div className="px-5 py-8 text-center text-xs text-slate-500">
                    Activity will appear here as you manage trips and documents.
                  </div>
                ) : (
                  statsData.recentActivity.slice(0, 7).map((act) => (
                    <div key={act._id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800">{act.action}</span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          {formatRelativeTime(act.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        {act.description}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>

        <DisclaimerBanner />
      </div>

      <TripFormModal
        open={createTripOpen}
        onClose={() => setCreateTripOpen(false)}
        onSaved={(newTrip) => {
          loadDashboard();
          navigate(`/trips/${newTrip._id}`);
        }}
      />
    </AppLayout>
  );
}
