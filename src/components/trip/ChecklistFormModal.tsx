import React, { useEffect, useState } from 'react';
import { Modal } from '../Modal';
import { checklistApi, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { DOCUMENT_TYPES, type ChecklistItemRecord, type TravellerRecord } from '../../types';
import { formatInputDate } from '../../utils/format';

interface ChecklistFormModalProps {
  open: boolean;
  tripId: string;
  travellers: TravellerRecord[];
  onClose: () => void;
  onSaved: () => void;
  initialItem?: ChecklistItemRecord | null;
}

export function ChecklistFormModal({
  open,
  tripId,
  travellers,
  onClose,
  onSaved,
  initialItem,
}: ChecklistFormModalProps) {
  const { showToast } = useToast();

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<string>('Other Documents');
  const [description, setDescription] = useState('');
  const [travellerId, setTravellerId] = useState('');
  const [isRequired, setIsRequired] = useState(true);
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialItem) {
      setItemName(initialItem.itemName);
      setCategory(initialItem.category || 'Other Documents');
      setDescription(initialItem.description || '');
      setTravellerId(initialItem.travellerId || '');
      setIsRequired(initialItem.isRequired);
      setDueDate(formatInputDate(initialItem.dueDate));
    } else {
      setItemName('');
      setCategory('Other Documents');
      setDescription('');
      setTravellerId('');
      setIsRequired(true);
      setDueDate('');
    }
  }, [open, initialItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (itemName.trim().length < 2) {
      setError('Checklist item name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        itemName: itemName.trim(),
        category,
        description: description.trim(),
        travellerId: travellerId || null,
        isRequired,
        dueDate: dueDate || undefined,
      };
      if (initialItem) {
        await checklistApi.update(initialItem._id, payload);
        showToast('Checklist item updated.');
      } else {
        await checklistApi.create(tripId, payload);
        showToast('Custom checklist item added.');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save checklist item.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialItem ? 'Edit Checklist Item' : 'Add Custom Checklist Item'}
      subtitle="Required items directly contribute to the Trip Readiness Score."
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
          <label htmlFor="chk-name" className="block text-sm font-medium text-slate-700 mb-1">
            Item Name
          </label>
          <input
            id="chk-name"
            type="text"
            required
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="e.g. Print signed employer travel letter"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="chk-cat" className="block text-sm font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              id="chk-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            >
              {DOCUMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="chk-trav" className="block text-sm font-medium text-slate-700 mb-1">
              Assigned Traveller
            </label>
            <select
              id="chk-trav"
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label htmlFor="chk-due" className="block text-sm font-medium text-slate-700 mb-1">
              Due Date (optional)
            </label>
            <input
              id="chk-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-5">
            <input
              type="checkbox"
              checked={isRequired}
              onChange={(e) => setIsRequired(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#173B67] focus:ring-[#4D9DE0]"
            />
            <span>Required for Trip Readiness Score</span>
          </label>
        </div>

        <div>
          <label htmlFor="chk-desc" className="block text-sm font-medium text-slate-700 mb-1">
            Description
          </label>
          <textarea
            id="chk-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Instructions or verification source…"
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
            {submitting ? 'Saving…' : initialItem ? 'Save Changes' : 'Add Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
