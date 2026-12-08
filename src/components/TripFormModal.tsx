import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { extractErrorMessage, tripsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { TravelType, TripPurpose, TripRecord, TripStatus } from '../types';
import { formatInputDate } from '../utils/format';

interface TripFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (trip: TripRecord) => void;
  initialTrip?: TripRecord | null;
}

const PURPOSES: TripPurpose[] = ['Tourism', 'Business', 'Education', 'Family', 'Other'];
const TRAVEL_TYPES: TravelType[] = ['International', 'Domestic'];
const STATUSES: TripStatus[] = ['Planning', 'Preparing', 'Ready', 'Completed', 'Cancelled'];

export function TripFormModal({ open, onClose, onSaved, initialTrip }: TripFormModalProps) {
  const { showToast } = useToast();

  const [tripName, setTripName] = useState('');
  const [destinationCountry, setDestinationCountry] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [purpose, setPurpose] = useState<TripPurpose>('Tourism');
  const [travelType, setTravelType] = useState<TravelType>('International');
  const [status, setStatus] = useState<TripStatus>('Planning');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialTrip) {
      setTripName(initialTrip.tripName);
      setDestinationCountry(initialTrip.destinationCountry);
      setDestinationCity(initialTrip.destinationCity);
      setDepartureDate(formatInputDate(initialTrip.departureDate));
      setReturnDate(formatInputDate(initialTrip.returnDate));
      setPurpose(initialTrip.purpose);
      setTravelType(initialTrip.travelType);
      setStatus(initialTrip.status);
      setNotes(initialTrip.notes || '');
    } else {
      setTripName('');
      setDestinationCountry('');
      setDestinationCity('');
      setDepartureDate('');
      setReturnDate('');
      setPurpose('Tourism');
      setTravelType('International');
      setStatus('Planning');
      setNotes('');
    }
  }, [open, initialTrip]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (tripName.trim().length < 2) {
      setError('Trip name must be at least 2 characters.');
      return;
    }
    if (!destinationCountry.trim() || !destinationCity.trim()) {
      setError('Destination country and city are required.');
      return;
    }
    if (!departureDate || !returnDate) {
      setError('Both departure date and return date are required.');
      return;
    }
    if (new Date(returnDate) < new Date(departureDate)) {
      setError('Return date cannot be earlier than the departure date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        tripName: tripName.trim(),
        destinationCountry: destinationCountry.trim(),
        destinationCity: destinationCity.trim(),
        departureDate,
        returnDate,
        purpose,
        travelType,
        status,
        notes: notes.trim(),
      };

      const saved = initialTrip
        ? await tripsApi.update(initialTrip._id, payload)
        : await tripsApi.create(payload);

      showToast(
        initialTrip
          ? 'Trip updated successfully.'
          : 'Trip created with suggested checklist items.'
      );
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save trip.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTrip ? 'Edit Trip' : 'Create New Trip'}
      subtitle={
        initialTrip
          ? 'Update itinerary details and trip readiness status.'
          : 'A tailored, non-authoritative document checklist will be suggested automatically.'
      }
      maxWidthClass="max-w-xl"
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
        <div>
          <label htmlFor="trip-name" className="block text-sm font-medium text-slate-700 mb-1">
            Trip Name
          </label>
          <input
            id="trip-name"
            type="text"
            required
            value={tripName}
            onChange={(e) => setTripName(e.target.value)}
            placeholder="e.g. Tokyo Q4 Conference"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="trip-country"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Destination Country
            </label>
            <input
              id="trip-country"
              type="text"
              required
              value={destinationCountry}
              onChange={(e) => setDestinationCountry(e.target.value)}
              placeholder="Japan"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="trip-city" className="block text-sm font-medium text-slate-700 mb-1">
              Destination City
            </label>
            <input
              id="trip-city"
              type="text"
              required
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              placeholder="Tokyo"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="trip-departure"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Departure Date
            </label>
            <input
              id="trip-departure"
              type="date"
              required
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="trip-return" className="block text-sm font-medium text-slate-700 mb-1">
              Return Date
            </label>
            <input
              id="trip-return"
              type="date"
              required
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="trip-type" className="block text-sm font-medium text-slate-700 mb-1">
              Travel Type
            </label>
            <select
              id="trip-type"
              value={travelType}
              onChange={(e) => setTravelType(e.target.value as TravelType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {TRAVEL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="trip-purpose" className="block text-sm font-medium text-slate-700 mb-1">
              Trip Purpose
            </label>
            <select
              id="trip-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as TripPurpose)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="trip-status" className="block text-sm font-medium text-slate-700 mb-1">
              Status
            </label>
            <select
              id="trip-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TripStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="trip-notes" className="block text-sm font-medium text-slate-700 mb-1">
            Notes
          </label>
          <textarea
            id="trip-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Special travel reminders, flight windows, or embassy verification notes…"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] disabled:opacity-60 rounded-lg transition-colors"
          >
            {submitting ? 'Saving…' : initialTrip ? 'Save Changes' : 'Create Trip'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
