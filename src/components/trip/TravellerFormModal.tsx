import React, { useEffect, useState } from 'react';
import { Modal } from '../Modal';
import { extractErrorMessage, travellersApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { TravellerRecord } from '../../types';
import { formatInputDate } from '../../utils/format';

interface TravellerFormModalProps {
  open: boolean;
  tripId: string;
  onClose: () => void;
  onSaved: () => void;
  initialTraveller?: TravellerRecord | null;
}

const RELATIONSHIPS = ['Self', 'Spouse', 'Child', 'Parent', 'Colleague', 'Friend', 'Other'];

export function TravellerFormModal({
  open,
  tripId,
  onClose,
  onSaved,
  initialTraveller,
}: TravellerFormModalProps) {
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [nationality, setNationality] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [passportExpiryDate, setPassportExpiryDate] = useState('');
  const [relationship, setRelationship] = useState('Self');
  const [contactInfo, setContactInfo] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialTraveller) {
      setFullName(initialTraveller.fullName);
      setDateOfBirth(formatInputDate(initialTraveller.dateOfBirth));
      setNationality(initialTraveller.nationality);
      setPassportNumber('');
      setPassportExpiryDate(formatInputDate(initialTraveller.passportExpiryDate));
      setRelationship(initialTraveller.relationship || 'Self');
      setContactInfo(initialTraveller.contactInfo || '');
    } else {
      setFullName('');
      setDateOfBirth('');
      setNationality('');
      setPassportNumber('');
      setPassportExpiryDate('');
      setRelationship('Companion');
      setContactInfo('');
    }
  }, [open, initialTraveller]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Traveller full name is required.');
      return;
    }
    if (nationality.trim().length < 2) {
      setError('Nationality is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: fullName.trim(),
        dateOfBirth: dateOfBirth || undefined,
        nationality: nationality.trim(),
        passportExpiryDate: passportExpiryDate || undefined,
        relationship: relationship.trim() || 'Companion',
        contactInfo: contactInfo.trim(),
      };
      if (passportNumber.trim()) {
        payload.passportNumber = passportNumber.trim();
      }

      if (initialTraveller) {
        await travellersApi.update(initialTraveller._id, payload);
        showToast('Traveller profile updated.');
      } else {
        await travellersApi.create(tripId, payload);
        showToast('Traveller added with individual document checklist.');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save traveller.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTraveller ? 'Edit Traveller' : 'Add Traveller'}
      subtitle={
        initialTraveller
          ? 'Passport numbers are masked in the interface for privacy.'
          : 'Each traveller automatically receives an individual document checklist.'
      }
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
          <label htmlFor="trav-name" className="block text-sm font-medium text-slate-700 mb-1">
            Full Name
          </label>
          <input
            id="trav-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Jordan Patel"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="trav-nat" className="block text-sm font-medium text-slate-700 mb-1">
              Nationality
            </label>
            <input
              id="trav-nat"
              type="text"
              required
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              placeholder="e.g. United States"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="trav-rel" className="block text-sm font-medium text-slate-700 mb-1">
              Relationship to Trip Owner
            </label>
            <select
              id="trav-rel"
              value={RELATIONSHIPS.includes(relationship) ? relationship : 'Other'}
              onChange={(e) => setRelationship(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {RELATIONSHIPS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="trav-dob" className="block text-sm font-medium text-slate-700 mb-1">
              Date of Birth
            </label>
            <input
              id="trav-dob"
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label
              htmlFor="trav-passport-exp"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Passport Expiry Date
            </label>
            <input
              id="trav-passport-exp"
              type="date"
              value={passportExpiryDate}
              onChange={(e) => setPassportExpiryDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="trav-passport-num"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Passport Number (optional)
            </label>
            <input
              id="trav-passport-num"
              type="password"
              autoComplete="off"
              value={passportNumber}
              onChange={(e) => setPassportNumber(e.target.value)}
              placeholder={
                initialTraveller?.hasPassportNumber
                  ? `Stored (${initialTraveller.passportNumberMasked})`
                  : 'Masked after saving'
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="trav-contact" className="block text-sm font-medium text-slate-700 mb-1">
              Contact Info (optional)
            </label>
            <input
              id="trav-contact"
              type="text"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="Phone or email"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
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
            {submitting ? 'Saving…' : initialTraveller ? 'Save Traveller' : 'Add Traveller'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
