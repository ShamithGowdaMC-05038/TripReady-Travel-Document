import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  MapPin,
  Calendar,
  Users,
  Pencil,
  Trash2,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { extractErrorMessage, tripsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { TripRecord, TripStatus } from '../types';
import { ReadinessRing } from '../components/ReadinessRing';
import { TripFormModal } from '../components/TripFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDate, getTripStatusTextClass } from '../utils/format';

const STATUS_FILTERS: Array<'All' | TripStatus> = [
  'All',
  'Planning',
  'Preparing',
  'Ready',
  'Completed',
  'Cancelled',
];

export function TripsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TripStatus>('All');
  const [timeframeFilter, setTimeframeFilter] = useState<'all' | 'upcoming' | 'completed'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<TripRecord | null>(null);
  const [deletingTrip, setDeletingTrip] = useState<TripRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingTrip(null);
      setFormOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    try {
      const data = await tripsApi.list({
        search: search.trim() || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        timeframe: timeframeFilter !== 'all' ? timeframeFilter : undefined,
      });
      setTrips(data.trips);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load trips.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, timeframeFilter, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadTrips();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadTrips]);

  const handleConfirmDelete = async () => {
    if (!deletingTrip) return;
    setDeleting(true);
    try {
      await tripsApi.remove(deletingTrip._id);
      showToast(`Deleted "${deletingTrip.tripName}" and associated records.`);
      setDeletingTrip(null);
      loadTrips();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete trip.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      onOpenNewTrip={() => {
        setEditingTrip(null);
        setFormOpen(true);
      }}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Trips</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Search, filter, and manage travel readiness across all your itineraries.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingTrip(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Create New Trip</span>
          </button>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <label htmlFor="trips-search" className="sr-only">
                Search trips by name, destination, traveller, or document
              </label>
              <input
                id="trips-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by trip name, destination, traveller, or document…"
                className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              {(
                [
                  ['all', 'All Trips'],
                  ['upcoming', 'Upcoming'],
                  ['completed', 'Completed'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTimeframeFilter(val)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    timeframeFilter === val
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
            <span className="text-xs text-slate-500 mr-1">Status:</span>
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[#173B67] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Trips Grid / List */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-xl p-5 h-44 animate-pulse"
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
            <p className="text-base font-semibold text-slate-900">No trips match your filters</p>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Try adjusting your search query or create a new trip to start building your travel
              document checklist.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingTrip(null);
                setFormOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create New Trip</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {trips.map((trip) => (
              <article
                key={trip._id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                        <span className={getTripStatusTextClass(trip.status)}>{trip.status}</span>
                        <span aria-hidden="true">·</span>
                        <span>{trip.travelType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{trip.purpose}</span>
                        {trip.isDemoData && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#173B67]">Demo</span>
                          </>
                        )}
                      </div>
                      <Link
                        to={`/trips/${trip._id}`}
                        className="font-display text-lg font-semibold text-slate-900 hover:text-[#173B67] transition-colors block truncate"
                      >
                        {trip.tripName}
                      </Link>
                    </div>
                    <ReadinessRing score={trip.readiness.score} size={56} strokeWidth={5} />
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>
                        {trip.destinationCity}, {trip.destinationCountry}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>
                        {formatDate(trip.departureDate)} – {formatDate(trip.returnDate)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>
                        {trip.travellerCount} traveller{trip.travellerCount === 1 ? '' : 's'} ·{' '}
                        {trip.readiness.completedRequired}/{trip.readiness.totalRequired} required
                        checklist items completed
                      </span>
                    </div>
                  </div>

                  {(trip.readiness.expiredDocumentsCount > 0 ||
                    trip.readiness.missingDocumentsCount > 0 ||
                    trip.readiness.missingExpectedBookings.length > 0) && (
                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {trip.readiness.expiredDocumentsCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          {trip.readiness.expiredDocumentsCount} expired
                        </span>
                      )}
                      {trip.readiness.missingDocumentsCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          {trip.readiness.missingDocumentsCount} missing doc
                        </span>
                      )}
                      {trip.readiness.missingExpectedBookings.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          Missing {trip.readiness.missingExpectedBookings.join(', ')}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    to={`/trips/${trip._id}`}
                    className="text-xs font-semibold text-[#173B67] hover:underline"
                  >
                    Open Trip Workspace →
                  </Link>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTrip(trip);
                        setFormOpen(true);
                      }}
                      aria-label={`Edit ${trip.tripName}`}
                      className="p-2 text-slate-500 hover:text-[#173B67] hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingTrip(trip)}
                      aria-label={`Delete ${trip.tripName}`}
                      className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <TripFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initialTrip={editingTrip}
        onSaved={() => loadTrips()}
      />

      <ConfirmDialog
        open={Boolean(deletingTrip)}
        onClose={() => setDeletingTrip(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Trip"
        description={`Are you sure you want to delete "${deletingTrip?.tripName}"? This will permanently remove all travellers, documents, uploaded files, checklist items, and bookings associated with this trip.`}
        confirmLabel="Delete Trip"
      />
    </AppLayout>
  );
}
