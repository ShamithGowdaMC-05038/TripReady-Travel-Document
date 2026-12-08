import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, Upload, Download, Trash2, ExternalLink } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { documentsApi, extractErrorMessage, tripsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { DocumentRecord, TripRecord } from '../types';
import { formatDate, formatFileSize, getDocumentStatusTone } from '../utils/format';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

const STATUS_TABS = ['All', 'Expired', 'Expiring Soon', 'Missing', 'Valid', 'Pending Verification'];

export function DocumentsPage() {
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [tripFilter, setTripFilter] = useState('all');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadDocId, setUploadDocId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [docsRes, tripsRes] = await Promise.all([
        documentsApi.listAll({
          status: statusFilter !== 'All' ? statusFilter : undefined,
          search: search.trim() || undefined,
          tripId: tripFilter !== 'all' ? tripFilter : undefined,
        }),
        tripsApi.list({ limit: 50 }),
      ]);
      setDocuments(docsRes);
      setTrips(tripsRes.trips);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load documents.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, tripFilter, showToast]);

  useEffect(() => {
    const t = window.setTimeout(() => loadData(), 160);
    return () => window.clearTimeout(t);
  }, [loadData]);

  const handleUploadTrigger = (docId: string) => {
    setUploadDocId(docId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadDocId) return;
    try {
      await documentsApi.uploadFile(uploadDocId, file);
      showToast(`Uploaded "${file.name}" securely.`);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Upload rejected.'), 'error');
    } finally {
      setUploadDocId(null);
    }
  };

  const handleDownload = async (doc: DocumentRecord) => {
    try {
      await documentsApi.downloadFile(doc._id, doc.originalFileName || `${doc.documentName}.pdf`);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to download file.'), 'error');
    }
  };

  const handleDelete = async (doc: DocumentRecord) => {
    try {
      await documentsApi.remove(doc._id);
      showToast(`Deleted "${doc.documentName}".`);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete document.'), 'error');
    }
  };

  return (
    <AppLayout>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Documents Vault</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Search and filter every passport, visa, policy, and ticket across all your trips.
          </p>
        </div>

        {/* Search & Filters */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <label htmlFor="vault-search" className="sr-only">
                Search documents
              </label>
              <input
                id="vault-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by document name, type, traveller, or trip…"
                className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D9DE0]"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="vault-trip-filter" className="text-xs text-slate-500 whitespace-nowrap">
                Trip:
              </label>
              <select
                id="vault-trip-filter"
                value={tripFilter}
                onChange={(e) => setTripFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white min-w-[180px]"
              >
                <option value="all">All Trips</option>
                {trips.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.tripName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            {STATUS_TABS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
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

        {/* Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 bg-slate-100 rounded" />
              ))}
            </div>
          ) : documents.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold text-slate-900">No matching documents found</p>
              <p className="text-xs text-slate-500 mt-1">
                Adjust your filters or open a trip to add new documents.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Trip</th>
                  <th className="py-3 px-4">Traveller</th>
                  <th className="py-3 px-4">Expiry</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">File</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {documents.map((doc) => {
                  const tone = getDocumentStatusTone(doc.status, doc.alertTier);
                  return (
                    <tr key={doc._id} className="hover:bg-[#F6F8FC]/60">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900">{doc.documentName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {doc.documentType}
                          {doc.hasDocumentNumber ? ` · ${doc.documentNumberMasked}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <Link
                          to={`/trips/${doc.tripId}?tab=documents`}
                          className="text-[#173B67] font-medium hover:underline inline-flex items-center gap-1"
                        >
                          <span>{doc.tripName || 'View Trip'}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {doc.travellerName || 'Shared'}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-700">
                        {formatDate(doc.expiryDate)}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span className={tone.textClass}>{tone.label}</span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {doc.hasFile ? (
                          <button
                            type="button"
                            onClick={() => handleDownload(doc)}
                            className="inline-flex items-center gap-1 text-[#173B67] font-medium hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="truncate max-w-[120px]">{doc.originalFileName}</span>
                            {doc.fileSize ? (
                              <span className="text-slate-400 font-mono">
                                ({formatFileSize(doc.fileSize)})
                              </span>
                            ) : null}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleUploadTrigger(doc._id)}
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-[#173B67] font-medium"
                          >
                            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Attach</span>
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          aria-label={`Delete ${doc.documentName}`}
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <DisclaimerBanner compact />
      </div>
    </AppLayout>
  );
}
