import React, { useEffect, useState } from 'react';
import { Modal } from '../Modal';
import { documentsApi, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  DOCUMENT_TYPES,
  type DocumentRecord,
  type DocumentType,
  type TravellerRecord,
} from '../../types';
import { formatInputDate } from '../../utils/format';

interface DocumentFormModalProps {
  open: boolean;
  tripId: string;
  travellers: TravellerRecord[];
  onClose: () => void;
  onSaved: () => void;
  initialDoc?: DocumentRecord | null;
}

export function DocumentFormModal({
  open,
  tripId,
  travellers,
  onClose,
  onSaved,
  initialDoc,
}: DocumentFormModalProps) {
  const { showToast } = useToast();

  const [documentName, setDocumentName] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('Passport');
  const [travellerId, setTravellerId] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [isMissing, setIsMissing] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'Verified' | 'Pending Verification'>(
    'Verified'
  );
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSelectedFile(null);
    if (initialDoc) {
      setDocumentName(initialDoc.documentName);
      setDocumentType(initialDoc.documentType);
      setTravellerId(initialDoc.travellerId || '');
      setDocumentNumber('');
      setIssueDate(formatInputDate(initialDoc.issueDate));
      setExpiryDate(formatInputDate(initialDoc.expiryDate));
      setIsMissing(Boolean(initialDoc.isMissing));
      setVerificationStatus(initialDoc.verificationStatus || 'Verified');
      setNotes(initialDoc.notes || '');
    } else {
      setDocumentName('');
      setDocumentType('Passport');
      setTravellerId(travellers[0]?._id || '');
      setDocumentNumber('');
      setIssueDate('');
      setExpiryDate('');
      setIsMissing(false);
      setVerificationStatus('Verified');
      setNotes('');
    }
  }, [open, initialDoc, travellers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (documentName.trim().length < 2) {
      setError('Document name is required.');
      return;
    }

    if (selectedFile) {
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
      if (!allowedTypes.includes(selectedFile.type)) {
        setError('Unsupported file format. Only PDF, JPG, and PNG files are allowed.');
        return;
      }
      if (selectedFile.size > 5 * 1024 * 1024) {
        setError('File size must be 5 MB or less.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        documentName: documentName.trim(),
        documentType,
        travellerId: travellerId || null,
        issueDate: issueDate || undefined,
        expiryDate: expiryDate || undefined,
        isMissing,
        verificationStatus,
        notes: notes.trim(),
      };
      if (documentNumber.trim()) {
        payload.documentNumber = documentNumber.trim();
      }

      const savedDoc = initialDoc
        ? await documentsApi.update(initialDoc._id, payload)
        : await documentsApi.create(tripId, payload);

      if (selectedFile) {
        await documentsApi.uploadFile(savedDoc._id, selectedFile);
      }

      showToast(
        initialDoc
          ? 'Document updated and expiry status recalculated.'
          : 'Document saved and expiry monitoring updated.'
      );
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save document.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialDoc ? 'Edit Document' : 'Add Travel Document'}
      subtitle="Expiry status (Expired, Expiring Soon, Valid) is computed automatically on the server."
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-name" className="block text-sm font-medium text-slate-700 mb-1">
              Document Name
            </label>
            <input
              id="doc-name"
              type="text"
              required
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              placeholder="e.g. Japan Tourist eVisa"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="doc-type" className="block text-sm font-medium text-slate-700 mb-1">
              Document Category
            </label>
            <select
              id="doc-type"
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value as DocumentType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {DOCUMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-traveller" className="block text-sm font-medium text-slate-700 mb-1">
              Assigned Traveller
            </label>
            <select
              id="doc-traveller"
              value={travellerId}
              onChange={(e) => setTravellerId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              <option value="">Shared (Entire Trip)</option>
              {travellers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="doc-number" className="block text-sm font-medium text-slate-700 mb-1">
              Document Number (optional)
            </label>
            <input
              id="doc-number"
              type="text"
              autoComplete="off"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              placeholder={
                initialDoc?.hasDocumentNumber
                  ? `Stored (${initialDoc.documentNumberMasked})`
                  : 'Masked in tables'
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-issue" className="block text-sm font-medium text-slate-700 mb-1">
              Issue Date (optional)
            </label>
            <input
              id="doc-issue"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
          <div>
            <label htmlFor="doc-expiry" className="block text-sm font-medium text-slate-700 mb-1">
              Expiry Date (optional)
            </label>
            <input
              id="doc-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label htmlFor="doc-verify" className="block text-sm font-medium text-slate-700 mb-1">
              Verification Status
            </label>
            <select
              id="doc-verify"
              value={verificationStatus}
              onChange={(e) =>
                setVerificationStatus(e.target.value as 'Verified' | 'Pending Verification')
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              <option value="Verified">Verified</option>
              <option value="Pending Verification">Pending Verification</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-5">
            <input
              type="checkbox"
              checked={isMissing}
              onChange={(e) => setIsMissing(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
            />
            <span>Flag as currently missing</span>
          </label>
        </div>

        <div>
          <label htmlFor="doc-file" className="block text-sm font-medium text-slate-700 mb-1">
            Upload File (PDF, JPG, PNG · Max 5 MB)
          </label>
          <input
            id="doc-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#EBF4FC] file:text-[#173B67] hover:file:bg-[#dcebfa] border border-slate-200 rounded-lg p-1.5"
          />
          {initialDoc?.hasFile && !selectedFile && (
            <p className="text-xs text-slate-500 mt-1">
              Current file stored securely: <span className="font-mono">{initialDoc.originalFileName}</span>
            </p>
          )}
        </div>

        <div>
          <label htmlFor="doc-notes" className="block text-sm font-medium text-slate-700 mb-1">
            Notes
          </label>
          <textarea
            id="doc-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Renewal appointment date, policy coverage summary, or verification notes…"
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
            {submitting ? 'Saving…' : initialDoc ? 'Save Document' : 'Add Document'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
