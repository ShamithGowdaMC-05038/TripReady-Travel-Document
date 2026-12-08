import React, { useEffect, useState } from 'react';
import { Modal } from '../Modal';
import { bookingsApi, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  BOOKING_TYPES,
  type BookingRecord,
  type BookingStatus,
  type BookingType,
} from '../../types';
import { formatInputDate } from '../../utils/format';

interface BookingFormModalProps {
  open: boolean;
  tripId: string;
  onClose: () => void;
  onSaved: () => void;
  initialBooking?: BookingRecord | null;
}

const BOOKING_STATUSES: BookingStatus[] = ['Confirmed', 'Pending', 'Cancelled'];

export function BookingFormModal({
  open,
  tripId,
  onClose,
  onSaved,
  initialBooking,
}: BookingFormModalProps) {
  const { showToast } = useToast();

  const [bookingType, setBookingType] = useState<BookingType>('Flight');
  const [providerName, setProviderName] = useState('');
  const [confirmationNumber, setConfirmationNumber] = useState('');
  const [bookingDate, setBookingDate] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [referenceDetails, setReferenceDetails] = useState('');
  const [status, setStatus] = useState<BookingStatus>('Confirmed');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialBooking) {
      setBookingType(initialBooking.bookingType);
      setProviderName(initialBooking.providerName);
      setConfirmationNumber(initialBooking.confirmationNumber || '');
      setBookingDate(formatInputDate(initialBooking.bookingDate));
      setTravelDate(formatInputDate(initialBooking.travelDate));
      setReferenceDetails(initialBooking.referenceDetails || '');
      setStatus(initialBooking.status || 'Confirmed');
    } else {
      setBookingType('Flight');
      setProviderName('');
      setConfirmationNumber('');
      setBookingDate('');
      setTravelDate('');
      setReferenceDetails('');
      setStatus('Confirmed');
    }
  }, [open, initialBooking]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (providerName.trim().length < 2) {
      setError('Provider name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        bookingType,
        providerName: providerName.trim(),
        confirmationNumber: confirmationNumber.trim(),
        bookingDate: bookingDate || undefined,
        travelDate: travelDate || undefined,
        referenceDetails: referenceDetails.trim(),
        status,
      };
      if (initialBooking) {
        await bookingsApi.update(initialBooking._id, payload);
        showToast('Booking updated successfully.');
      } else {
        await bookingsApi.create(tripId, payload);
        showToast('Booking saved to trip itinerary.');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save booking.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialBooking ? 'Edit Booking' : 'Add Booking'}
      subtitle="Track flights, hotels, trains, rentals, and confirmation numbers."
    >
      {error && (
        <div
          role="alert"
          className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bk-type" className="block text-sm font-medium text-slate-700 mb-1">
              Booking Type
            </label>
            <select
              id="bk-type"
              value={bookingType}
              onChange={(e) => setBookingType(e.target.value as BookingType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {BOOKING_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bk-status" className="block text-sm font-medium text-slate-700 mb-1">
              Status
            </label>
            <select
              id="bk-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as BookingStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {BOOKING_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bk-provider" className="block text-sm font-medium text-slate-700 mb-1">
              Provider Name
            </label>
            <input
              id="bk-provider"
              type="text"
              required
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="e.g. ANA Airlines / Hyatt Regency"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="bk-conf" className="block text-sm font-medium text-slate-700 mb-1">
              Confirmation Number
            </label>
            <input
              id="bk-conf"
              type="text"
              value={confirmationNumber}
              onChange={(e) => setConfirmationNumber(e.target.value)}
              placeholder="e.g. NH82KL"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bk-booked" className="block text-sm font-medium text-slate-700 mb-1">
              Booking Date
            </label>
            <input
              id="bk-booked"
              type="date"
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="bk-travel" className="block text-sm font-medium text-slate-700 mb-1">
              Travel / Check-in Date
            </label>
            <input
              id="bk-travel"
              type="date"
              value={travelDate}
              onChange={(e) => setTravelDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="bk-ref" className="block text-sm font-medium text-slate-700 mb-1">
            Reference Details
          </label>
          <textarea
            id="bk-ref"
            rows={2}
            value={referenceDetails}
            onChange={(e) => setReferenceDetails(e.target.value)}
            placeholder="Terminal, flight number, hotel address, or check-in instructions…"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] disabled:opacity-60 rounded-lg"
          >
            {submitting ? 'Saving…' : initialBooking ? 'Save Booking' : 'Add Booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
