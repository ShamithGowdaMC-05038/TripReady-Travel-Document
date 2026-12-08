import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Download,
  CheckCircle2,
  Circle,
  AlertCircle,
  AlertTriangle,
  Clock,
  FileText,
  Plane,
  Building2,
  Train,
  Car,
  Bus,
  Ticket,
  Shield,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import {
  bookingsApi,
  checklistApi,
  documentsApi,
  extractErrorMessage,
  travellersApi,
  tripsApi,
} from '../services/api';
import { useToast } from '../context/ToastContext';
import type {
  BookingRecord,
  ChecklistItemRecord,
  DocumentRecord,
  TravellerRecord,
  TripDetailResponse,
} from '../types';
import { ReadinessRing } from '../components/ReadinessRing';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { TripFormModal } from '../components/TripFormModal';
import { TravellerFormModal } from '../components/trip/TravellerFormModal';
import { DocumentFormModal } from '../components/trip/DocumentFormModal';
import { ChecklistFormModal } from '../components/trip/ChecklistFormModal';
import { BookingFormModal } from '../components/trip/BookingFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  formatCountdown,
  formatDate,
  formatFileSize,
  formatRelativeTime,
  getDocumentStatusTone,
  getTripStatusTextClass,
} from '../utils/format';

type TripTab = 'overview' | 'travellers' | 'documents' | 'checklist' | 'bookings' | 'activity';

const TABS: Array<{ id: TripTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'travellers', label: 'Travellers' },
  { id: 'documents', label: 'Documents' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'activity', label: 'Activity' },
];

export function TripDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const initialTab = (searchParams.get('tab') as TripTab) || 'overview';
  const [activeTab, setActiveTab] = useState<TripTab>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );

  const [detail, setDetail] = useState<TripDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals state
  const [editTripOpen, setEditTripOpen] = useState(false);
  const [deleteTripOpen, setDeleteTripOpen] = useState(false);
  const [travellerModalOpen, setTravellerModalOpen] = useState(false);
  const [editingTraveller, setEditingTraveller] = useState<TravellerRecord | null>(null);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<DocumentRecord | null>(null);
  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [editingChecklist, setEditingChecklist] = useState<ChecklistItemRecord | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(null);

  // Filters inside tabs
  const [docStatusFilter, setDocStatusFilter] = useState<string>('All');
  const [checklistFilter, setChecklistFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [checklistTravellerFilter, setChecklistTravellerFilter] = useState<string>('all');

  // Quick upload input ref
  const fileUploadRef = useRef<HTMLInputElement | null>(null);
  const [uploadTargetDocId, setUploadTargetDocId] = useState<string | null>(null);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);

  const loadTripDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await tripsApi.getById(id);
      setDetail(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load trip details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTripDetail();
  }, [loadTripDetail]);

  useEffect(() => {
    if (searchParams.get('add') === '1' && activeTab === 'travellers') {
      setEditingTraveller(null);
      setTravellerModalOpen(true);
      searchParams.delete('add');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, activeTab, setSearchParams]);

  const handleTabChange = (tab: TripTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const handleToggleChecklist = async (item: ChecklistItemRecord) => {
    try {
      const res = await checklistApi.update(item._id, { isCompleted: !item.isCompleted });
      setDetail((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          trip: res.readiness ? { ...prev.trip, readiness: res.readiness } : prev.trip,
          checklist: prev.checklist.map((c) =>
            c._id === item._id ? { ...c, isCompleted: !item.isCompleted } : c
          ),
        };
      });
      showToast(
        !item.isCompleted
          ? `Completed "${item.itemName}".`
          : `Marked "${item.itemName}" as pending.`,
        'info'
      );
      loadTripDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to update checklist item.'), 'error');
    }
  };

  const handleDeleteChecklist = async (item: ChecklistItemRecord) => {
    try {
      await checklistApi.remove(item._id);
      showToast('Checklist item removed.');
      loadTripDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete item.'), 'error');
    }
  };

  const handleDeleteTraveller = async (traveller: TravellerRecord) => {
    try {
      await travellersApi.remove(traveller._id);
      showToast(`Removed traveller ${traveller.fullName}.`);
      loadTripDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to remove traveller.'), 'error');
    }
  };

  const handleDeleteDocument = async (doc: DocumentRecord) => {
    try {
      await documentsApi.remove(doc._id);
      showToast(`Deleted document "${doc.documentName}".`);
      loadTripDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete document.'), 'error');
    }
  };

  const handleTriggerFileUpload = (docId: string) => {
    setUploadTargetDocId(docId);
    fileUploadRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadTargetDocId) return;

    setUploadingDocId(uploadTargetDocId);
    try {
      await documentsApi.uploadFile(uploadTargetDocId, file);
      showToast(`Uploaded "${file.name}" securely.`);
      loadTripDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, 'File upload rejected.'), 'error');
    } finally {
      setUploadingDocId(null);
      setUploadTargetDocId(null);
    }
  };

  const handleDownloadDocument = async (doc: DocumentRecord) => {
    try {
      await documentsApi.downloadFile(doc._id, doc.originalFileName || `${doc.documentName}.pdf`);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to download document.'), 'error');
    }
  };

  const handleDeleteBooking = async (booking: BookingRecord) => {
    try {
      await bookingsApi.remove(booking._id);
      showToast(`Deleted ${booking.bookingType} booking.`);
      loadTripDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete booking.'), 'error');
    }
  };

  const handleDeleteTrip = async () => {
    if (!id) return;
    try {
      await tripsApi.remove(id);
      showToast('Trip and associated records deleted.');
      navigate('/trips');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete trip.'), 'error');
    }
  };

  const getBookingIcon = (type: string) => {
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

  if (loading && !detail) {
    return (
      <AppLayout>
        <div className="space-y-4 animate-pulse">
          <div className="h-6 w-36 bg-slate-200 rounded" />
          <div className="h-36 bg-white border border-slate-200 rounded-xl" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl" />
        </div>
      </AppLayout>
    );
  }

  if (error || !detail) {
    return (
      <AppLayout>
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-lg mx-auto">
          <p className="text-base font-semibold text-slate-900">Trip unavailable</p>
          <p className="text-sm text-slate-500 mt-1">{error || 'This trip could not be found.'}</p>
          <Link
            to="/trips"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#173B67] rounded-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Trips
          </Link>
        </div>
      </AppLayout>
    );
  }

  const { trip, travellers, documents, checklist, bookings, activities } = detail;

  const filteredDocuments = documents.filter((d) => {
    if (docStatusFilter === 'All') return true;
    if (docStatusFilter === 'Expiring Soon') {
      return d.status === 'Expiring Soon' || d.alertTier === 'within_60_days';
    }
    return d.status === docStatusFilter;
  });

  const filteredChecklist = checklist.filter((c) => {
    if (checklistFilter === 'completed' && !c.isCompleted) return false;
    if (checklistFilter === 'pending' && c.isCompleted) return false;
    if (checklistTravellerFilter === 'shared' && c.travellerId !== null) return false;
    if (
      checklistTravellerFilter !== 'all' &&
      checklistTravellerFilter !== 'shared' &&
      c.travellerId !== checklistTravellerFilter
    ) {
      return false;
    }
    return true;
  });

  const flaggedDocs = documents.filter(
    (d) =>
      d.status === 'Expired' ||
      d.status === 'Expiring Soon' ||
      d.status === 'Missing' ||
      d.alertTier === 'within_60_days'
  );

  return (
    <AppLayout>
      {/* Hidden input for secure per-row file upload */}
      <input
        ref={fileUploadRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <div className="space-y-6">
        {/* Back link & Actions */}
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/trips"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#173B67] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Trips</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditTripOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Trip</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteTripOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Trip Hero Summary Card */}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className={getTripStatusTextClass(trip.status)}>{trip.status}</span>
                <span aria-hidden="true">·</span>
                <span>{trip.travelType}</span>
                <span aria-hidden="true">·</span>
                <span>{trip.purpose}</span>
                {trip.isDemoData && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#173B67] font-medium">Demonstration Data</span>
                  </>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                {trip.tripName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  {trip.destinationCity}, {trip.destinationCountry}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs sm:text-sm">
                  <Calendar className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  {formatDate(trip.departureDate)} – {formatDate(trip.returnDate)}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  {travellers.length} traveller{travellers.length === 1 ? '' : 's'}
                </span>
                <span className="font-mono tabular-nums text-xs font-semibold text-[#173B67]">
                  {formatCountdown(trip.daysUntilDeparture)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
              <ReadinessRing
                score={trip.readiness.score}
                size={84}
                strokeWidth={7}
                showLabel
                label={trip.readiness.label}
              />
              <div className="text-xs space-y-1 border-l border-slate-200 pl-4 tabular-nums">
                <p className="text-slate-700">
                  <span className="font-mono font-semibold text-slate-900">
                    {trip.readiness.completedRequired}/{trip.readiness.totalRequired}
                  </span>{' '}
                  required done
                </p>
                <p className="text-slate-600">
                  <span className="font-mono font-semibold text-amber-700">
                    {trip.readiness.pendingRequired}
                  </span>{' '}
                  pending
                </p>
                <p className="text-slate-600">
                  <span className="font-mono font-semibold text-red-700">
                    {trip.readiness.expiredDocumentsCount}
                  </span>{' '}
                  expired ·{' '}
                  <span className="font-mono font-semibold text-red-700">
                    {trip.readiness.missingDocumentsCount}
                  </span>{' '}
                  missing
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <DisclaimerBanner compact />
          </div>
        </section>

        {/* 6 Tabs Navigation */}
        <div
          role="tablist"
          aria-label="Trip sections"
          className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto pb-px"
        >
          {TABS.map((tab) => {
            const count =
              tab.id === 'travellers'
                ? travellers.length
                : tab.id === 'documents'
                  ? documents.length
                  : tab.id === 'checklist'
                    ? checklist.length
                    : tab.id === 'bookings'
                      ? bookings.length
                      : undefined;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => handleTabChange(tab.id)}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  selected
                    ? 'border-[#173B67] text-[#173B67]'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {count !== undefined && (
                  <span className="font-mono tabular-nums text-xs text-slate-400">({count})</span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              {/* Missing Bookings Warning */}
              {trip.readiness.missingExpectedBookings.length > 0 && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle
                      className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="text-sm font-semibold text-amber-900">
                        Expected booking information missing
                      </h2>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Missing: {trip.readiness.missingExpectedBookings.join(', ')}. Add confirmed
                        reservations so your trip itinerary is complete.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleTabChange('bookings');
                      setEditingBooking(null);
                      setBookingModalOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg whitespace-nowrap shrink-0"
                  >
                    Add Booking
                  </button>
                </div>
              )}

              {/* Pending Required Checklist Items */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Pending Required Items
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Complete these required items to raise your readiness score
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTabChange('checklist')}
                    className="text-xs font-semibold text-[#173B67] hover:underline"
                  >
                    Full checklist →
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {checklist.filter((c) => c.isRequired && !c.isCompleted).length === 0 ? (
                    <div className="px-5 py-8 text-center text-sm text-emerald-700 font-medium">
                      All required checklist items are completed.
                    </div>
                  ) : (
                    checklist
                      .filter((c) => c.isRequired && !c.isCompleted)
                      .slice(0, 6)
                      .map((item) => (
                        <div
                          key={item._id}
                          className="px-5 py-3.5 flex items-start justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleChecklist(item)}
                            className="flex items-start gap-3 text-left group flex-1 min-w-0"
                          >
                            <Circle className="w-4 h-4 text-slate-400 group-hover:text-[#173B67] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 group-hover:text-[#173B67]">
                                {item.itemName}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {item.category}
                                {item.travellerName ? ` · ${item.travellerName}` : ' · Shared trip'}
                                {item.dueDate ? ` · Due ${formatDate(item.dueDate)}` : ''}
                              </p>
                            </div>
                          </button>
                        </div>
                      ))
                  )}
                </div>
              </div>

              {/* Trip Notes */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="font-display text-base font-semibold text-slate-900">Trip Notes</h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed whitespace-pre-wrap">
                  {trip.notes || 'No notes added yet. Click "Edit Trip" to store itinerary notes.'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              {/* Expiry & Missing Document Warnings */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Document Warnings
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleTabChange('documents')}
                    className="text-xs font-semibold text-[#173B67] hover:underline"
                  >
                    Manage docs →
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {flaggedDocs.length === 0 ? (
                    <div className="px-5 py-8 text-center text-xs text-slate-500">
                      No expired, expiring, or missing documents flagged on this trip.
                    </div>
                  ) : (
                    flaggedDocs.map((doc) => {
                      const tone = getDocumentStatusTone(doc.status, doc.alertTier);
                      return (
                        <div key={doc._id} className="px-5 py-3.5 flex items-start gap-3">
                          {doc.status === 'Expired' || doc.status === 'Missing' ? (
                            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          ) : doc.status === 'Expiring Soon' ? (
                            <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {doc.documentName}
                              </p>
                              <span className={`text-xs whitespace-nowrap shrink-0 ${tone.textClass}`}>
                                {tone.label}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {doc.documentType}
                              {doc.travellerName ? ` · ${doc.travellerName}` : ''}
                              {doc.expiryDate ? ` · Exp ${formatDate(doc.expiryDate)}` : ''}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Quick Trip Stats */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                  Traveller Readiness Snapshot
                </h2>
                {travellers.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-xs text-slate-500">No travellers added yet.</p>
                    <button
                      type="button"
                      onClick={() => {
                        handleTabChange('travellers');
                        setEditingTraveller(null);
                        setTravellerModalOpen(true);
                      }}
                      className="mt-2 text-xs font-semibold text-[#173B67] hover:underline"
                    >
                      + Add First Traveller
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {travellers.map((t) => (
                      <div key={t._id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">
                            {t.fullName}{' '}
                            <span className="text-slate-400 font-normal">({t.relationship})</span>
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-700">
                            {t.readinessScore ?? 0}%
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#173B67] rounded-full transition-all duration-300"
                            style={{ width: `${t.readinessScore ?? 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TRAVELLERS */}
        {activeTab === 'travellers' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Travellers ({travellers.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Each traveller maintains individual document records and checklist readiness.
                  Passport numbers are masked for privacy.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingTraveller(null);
                  setTravellerModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Traveller</span>
              </button>
            </div>

            {travellers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-900">No travellers assigned yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Add each traveller on this trip to generate individual passport, visa, and
                  insurance checklists.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTraveller(null);
                    setTravellerModalOpen(true);
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#173B67] rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  Add Traveller
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {travellers.map((t) => (
                  <div
                    key={t._id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {t.relationship} · {t.nationality}
                        </p>
                        <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                          {t.fullName}
                        </h3>
                      </div>
                      <ReadinessRing score={t.readinessScore ?? 0} size={52} strokeWidth={4.5} />
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
                      <div>
                        <dt className="text-slate-400">Passport Number</dt>
                        <dd className="font-mono text-slate-800 mt-0.5 flex items-center gap-1">
                          <Shield className="w-3 h-3 text-slate-400" aria-hidden="true" />
                          {t.hasPassportNumber ? t.passportNumberMasked : 'Not provided'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Passport Expiry</dt>
                        <dd className="font-mono tabular-nums text-slate-800 mt-0.5">
                          {formatDate(t.passportExpiryDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Date of Birth</dt>
                        <dd className="font-mono tabular-nums text-slate-800 mt-0.5">
                          {formatDate(t.dateOfBirth)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Checklist Progress</dt>
                        <dd className="font-mono tabular-nums text-slate-800 mt-0.5">
                          {t.completedRequired ?? 0}/{t.totalRequired ?? 0} required done
                        </dd>
                      </div>
                    </dl>

                    {t.documentSummary && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs border-t border-slate-100 pt-3 tabular-nums">
                        <span className="text-slate-600">{t.documentSummary.total} docs</span>
                        <span className="text-emerald-700">{t.documentSummary.valid} valid</span>
                        {t.documentSummary.expiringSoon > 0 && (
                          <span className="text-orange-700 font-medium">
                            {t.documentSummary.expiringSoon} expiring
                          </span>
                        )}
                        {t.documentSummary.expired > 0 && (
                          <span className="text-red-700 font-semibold">
                            {t.documentSummary.expired} expired
                          </span>
                        )}
                        {t.documentSummary.missing > 0 && (
                          <span className="text-red-700 font-semibold">
                            {t.documentSummary.missing} missing
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setChecklistTravellerFilter(t._id);
                          handleTabChange('checklist');
                        }}
                        className="text-xs font-semibold text-[#173B67] hover:underline"
                      >
                        View individual checklist →
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTraveller(t);
                            setTravellerModalOpen(true);
                          }}
                          aria-label={`Edit ${t.fullName}`}
                          className="p-1.5 text-slate-500 hover:text-[#173B67] hover:bg-slate-100 rounded-lg"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTraveller(t)}
                          aria-label={`Remove ${t.fullName}`}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: DOCUMENTS */}
        {activeTab === 'documents' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Trip Documents ({documents.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Upload PDF, JPG, or PNG files securely (max 5 MB). Files are accessible only to
                  your authenticated account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingDoc(null);
                  setDocModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Document</span>
              </button>
            </div>

            {/* Filter bar */}
            <div className="flex flex-wrap items-center gap-1.5">
              {['All', 'Valid', 'Expiring Soon', 'Expired', 'Missing', 'Pending Verification'].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDocStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      docStatusFilter === st
                        ? 'bg-[#173B67] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            {filteredDocuments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-900">No documents in this view</p>
                <p className="text-xs text-slate-500 mt-1">
                  Add passports, visas, travel insurance policies, and booking confirmations to
                  track expiry dates.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[720px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">Document</th>
                      <th className="py-3 px-4">Traveller</th>
                      <th className="py-3 px-4">Expiry Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Attachment</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredDocuments.map((doc) => {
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
                          <td className="py-3.5 px-4 text-xs text-slate-600">
                            {doc.travellerName || 'Shared trip'}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-700">
                            {formatDate(doc.expiryDate)}
                            {doc.daysUntilExpiry !== null && (
                              <span className="block text-[11px] text-slate-400">
                                {doc.daysUntilExpiry < 0
                                  ? `${Math.abs(doc.daysUntilExpiry)}d overdue`
                                  : `In ${doc.daysUntilExpiry}d`}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className={tone.textClass}>{tone.label}</span>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            {doc.hasFile ? (
                              <button
                                type="button"
                                onClick={() => handleDownloadDocument(doc)}
                                className="inline-flex items-center gap-1.5 text-[#173B67] font-medium hover:underline"
                              >
                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                <span className="truncate max-w-[140px]">
                                  {doc.originalFileName}
                                </span>
                                {doc.fileSize ? (
                                  <span className="text-slate-400 font-mono">
                                    ({formatFileSize(doc.fileSize)})
                                  </span>
                                ) : null}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={uploadingDocId === doc._id}
                                onClick={() => handleTriggerFileUpload(doc._id)}
                                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#173B67] font-medium"
                              >
                                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {uploadingDocId === doc._id ? 'Uploading…' : 'Upload file'}
                                </span>
                              </button>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {doc.hasFile && (
                                <button
                                  type="button"
                                  onClick={() => handleTriggerFileUpload(doc._id)}
                                  aria-label={`Replace file for ${doc.documentName}`}
                                  className="p-1.5 text-slate-500 hover:text-[#173B67] hover:bg-slate-100 rounded-lg"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDoc(doc);
                                  setDocModalOpen(true);
                                }}
                                aria-label={`Edit ${doc.documentName}`}
                                className="p-1.5 text-slate-500 hover:text-[#173B67] hover:bg-slate-100 rounded-lg"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDocument(doc)}
                                aria-label={`Delete ${doc.documentName}`}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: SMART CHECKLIST */}
        {activeTab === 'checklist' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Smart Travel Checklist
                </h2>
                <p className="text-xs text-slate-500">
                  Suggested checklist items are tailored to {trip.travelType} {trip.purpose} travel.
                  Always verify official entry requirements independently.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingChecklist(null);
                  setChecklistModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Custom Item</span>
              </button>
            </div>

            {/* Progress bar + filters */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Required Checklist Progress: {trip.readiness.completedRequired} of{' '}
                  {trip.readiness.totalRequired} completed
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#173B67]">
                  {trip.readiness.score}%
                </span>
              </div>
              <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#173B67] rounded-full transition-all duration-300"
                  style={{ width: `${trip.readiness.score}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      ['all', 'All Items'],
                      ['pending', 'Pending'],
                      ['completed', 'Completed'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setChecklistFilter(val)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        checklistFilter === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="chk-trav-filter" className="text-xs text-slate-500">
                    Traveller:
                  </label>
                  <select
                    id="chk-trav-filter"
                    value={checklistTravellerFilter}
                    onChange={(e) => setChecklistTravellerFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="all">All Travellers &amp; Shared</option>
                    <option value="shared">Shared Trip Items Only</option>
                    {travellers.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Checklist Items List */}
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {filteredChecklist.length === 0 ? (
                <div className="px-6 py-10 text-center text-xs text-slate-500">
                  No checklist items match this filter.
                </div>
              ) : (
                filteredChecklist.map((item) => (
                  <div
                    key={item._id}
                    className="px-5 py-4 flex items-start justify-between gap-4 hover:bg-[#F6F8FC]/60 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleToggleChecklist(item)}
                        aria-label={
                          item.isCompleted
                            ? `Mark "${item.itemName}" as pending`
                            : `Mark "${item.itemName}" as completed`
                        }
                        className="mt-0.5 shrink-0 text-slate-400 hover:text-[#173B67] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D9DE0] rounded-full"
                      >
                        {item.isCompleted ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium ${
                            item.isCompleted ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {item.itemName}
                        </p>
                        {item.description && (
                          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                            {item.description}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className={item.isRequired ? 'text-[#173B67] font-medium' : ''}>
                            {item.isRequired ? 'Required' : 'Optional'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.travellerName || 'Shared trip'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.isSuggested ? 'Suggested guide' : 'Custom item'}</span>
                          {item.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Due {formatDate(item.dueDate)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingChecklist(item);
                          setChecklistModalOpen(true);
                        }}
                        aria-label={`Edit "${item.itemName}"`}
                        className="p-1.5 text-slate-400 hover:text-[#173B67] hover:bg-slate-100 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteChecklist(item)}
                        aria-label={`Delete "${item.itemName}"`}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* TAB 5: BOOKINGS */}
        {activeTab === 'bookings' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Trip Bookings ({bookings.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Keep transport and accommodation confirmation references organized alongside your
                  documents.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingBooking(null);
                  setBookingModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#173B67] hover:bg-[#1E4D85] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Booking</span>
              </button>
            </div>

            {trip.readiness.missingExpectedBookings.length > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900 flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  Missing expected booking information:{' '}
                  <strong>{trip.readiness.missingExpectedBookings.join(', ')}</strong>.
                </span>
              </div>
            )}

            {bookings.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-900">No bookings recorded yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Add your flight, hotel, rail, or car rental confirmations to clear missing booking
                  flags.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bookings.map((b) => {
                  const Icon = getBookingIcon(b.bookingType);
                  return (
                    <div
                      key={b._id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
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
                            <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5 truncate">
                              {b.providerName}
                            </h3>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBooking(b);
                              setBookingModalOpen(true);
                            }}
                            aria-label={`Edit ${b.providerName} booking`}
                            className="p-1.5 text-slate-400 hover:text-[#173B67] hover:bg-slate-100 rounded-lg"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBooking(b)}
                            aria-label={`Delete ${b.providerName} booking`}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <dl className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
                        <div>
                          <dt className="text-slate-400">Confirmation #</dt>
                          <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                            {b.confirmationNumber || '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">Travel Date</dt>
                          <dd className="font-mono tabular-nums text-slate-800 mt-0.5">
                            {formatDate(b.travelDate)}
                          </dd>
                        </div>
                      </dl>

                      {b.referenceDetails && (
                        <p className="text-xs text-slate-600 border-t border-slate-100 pt-2.5 leading-relaxed">
                          {b.referenceDetails}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 6: ACTIVITY */}
        {activeTab === 'activity' && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Trip Activity Log
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Audit trail of updates to travellers, documents, checklists, and bookings
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {activities.length === 0 ? (
                <div className="px-6 py-10 text-center text-xs text-slate-500">
                  No activity logged for this trip yet.
                </div>
              ) : (
                activities.map((a) => (
                  <div key={a._id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <FileText
                        className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{a.action}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{a.description}</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                      {formatRelativeTime(a.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </div>

      {/* Modals */}
      <TripFormModal
        open={editTripOpen}
        onClose={() => setEditTripOpen(false)}
        initialTrip={trip}
        onSaved={() => loadTripDetail()}
      />

      <ConfirmDialog
        open={deleteTripOpen}
        onClose={() => setDeleteTripOpen(false)}
        onConfirm={handleDeleteTrip}
        title="Delete Trip"
        description={`Delete "${trip.tripName}" permanently? All travellers, documents, uploaded files, checklist items, and bookings for this trip will be removed.`}
        confirmLabel="Delete Trip"
      />

      <TravellerFormModal
        open={travellerModalOpen}
        tripId={trip._id}
        onClose={() => setTravellerModalOpen(false)}
        onSaved={() => loadTripDetail()}
        initialTraveller={editingTraveller}
      />

      <DocumentFormModal
        open={docModalOpen}
        tripId={trip._id}
        travellers={travellers}
        onClose={() => setDocModalOpen(false)}
        onSaved={() => loadTripDetail()}
        initialDoc={editingDoc}
      />

      <ChecklistFormModal
        open={checklistModalOpen}
        tripId={trip._id}
        travellers={travellers}
        onClose={() => setChecklistModalOpen(false)}
        onSaved={() => loadTripDetail()}
        initialItem={editingChecklist}
      />

      <BookingFormModal
        open={bookingModalOpen}
        tripId={trip._id}
        onClose={() => setBookingModalOpen(false)}
        onSaved={() => loadTripDetail()}
        initialBooking={editingBooking}
      />
    </AppLayout>
  );
}
