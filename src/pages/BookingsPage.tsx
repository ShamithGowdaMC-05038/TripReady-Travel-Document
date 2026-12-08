import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plane, Building2, Train, Bus, Car, Ticket, ExternalLink, Trash2 } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { bookingsApi, extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { BookingRecord } from '../types';
import { formatDate } from '../utils/format';

export function BookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string>('All');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await bookingsApi.listAll();
      setBookings(data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load bookings.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleDelete = async (booking: BookingRecord) => {
    try {
      await bookingsApi.remove(booking._id);
      showToast(`Removed ${booking.bookingType} booking.`);
      loadBookings();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete booking.'), 'error');
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'Flight':
        return Plane;
      case 'Hotel':
        return Building2;
      case 'Train':
        return Train;
      case 'Bus':
        return Bus;
      case 'Car Rental':
        return Car;
      default:
        return Ticket;
    }
  };

  const filtered = bookings.filter((b) => typeFilter === 'All' || b.bookingType === typeFilter);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Bookings</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Central directory of flight, accommodation, rail, and rental confirmations across your
              trips.
            </p>
          </div>
          <Link
            to="/trips"
            className="text-xs font-semibold text-[#173B67] hover:underline whitespace-nowrap"
          >
            Select a trip to add new bookings →
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Flight', 'Hotel', 'Train', 'Bus', 'Car Rental', 'Other'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                typeFilter === type
                  ? 'bg-[#173B67] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-900">No bookings recorded</p>
            <p className="text-xs text-slate-500 mt-1">
              Open any trip and switch to its Bookings tab to add flight or hotel confirmations.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((b) => {
              const Icon = getIcon(b.bookingType);
              return (
                <div
                  key={b._id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-lg bg-[#EBF4FC] text-[#173B67] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>{b.bookingType}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              b.status === 'Confirmed'
                                ? 'text-emerald-700 font-medium'
                                : b.status === 'Cancelled'
                                  ? 'text-red-700 font-medium'
                                  : 'text-amber-700 font-medium'
                            }
                          >
                            {b.status}
                          </span>
                        </div>
                        <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                          {b.providerName}
                        </h2>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(b)}
                      aria-label={`Delete ${b.providerName} booking`}
                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <dl className="grid grid-cols-3 gap-3 text-xs border-t border-slate-100 pt-3">
                    <div>
                      <dt className="text-slate-400">Trip</dt>
                      <dd className="mt-0.5">
                        <Link
                          to={`/trips/${b.tripId}?tab=bookings`}
                          className="text-[#173B67] font-medium hover:underline inline-flex items-center gap-1"
                        >
                          <span className="truncate max-w-[120px]">{b.tripName}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </Link>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Confirmation</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                        {b.confirmationNumber || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Travel Date</dt>
                      <dd className="font-mono tabular-nums text-slate-700 mt-0.5">
                        {formatDate(b.travelDate)}
                      </dd>
                    </div>
                  </dl>

                  {b.referenceDetails && (
                    <p className="text-xs text-slate-600 border-t border-slate-100 pt-2.5">
                      {b.referenceDetails}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
