import type {
  ActivityRecord,
  BookingRecord,
  ChecklistItemRecord,
  DashboardAlertsResponse,
  DashboardStatsResponse,
  DocumentRecord,
  DocumentStatus,
  DocumentType,
  ExpiryAlertTier,
  NotificationRecord,
  ReadinessLabel,
  ReadinessSummary,
  TravellerRecord,
  TripDetailResponse,
  TripRecord,
  UserProfile,
} from '../types';

/**
 * Static Preview Adapter — used ONLY when TripReady is hosted on a static-only
 * environment (such as GitHub Pages) with no live Express + MongoDB backend reachable.
 * When the Express server is running (local dev, Cloud Run, or VITE_API_BASE_URL),
 * all requests use the real MERN REST API and MongoDB database.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function offsetIso(days: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function maskNumber(val?: string): string {
  if (!val) return '';
  const cleaned = val.trim();
  if (cleaned.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

function evalExpiry(
  expiryDate?: string | null,
  isMissing?: boolean,
  verificationStatus?: 'Verified' | 'Pending Verification'
): { status: DocumentStatus; alertTier: ExpiryAlertTier; daysUntilExpiry: number | null } {
  if (isMissing) return { status: 'Missing', alertTier: 'missing', daysUntilExpiry: null };
  if (!expiryDate) {
    return {
      status: verificationStatus === 'Pending Verification' ? 'Pending Verification' : 'Valid',
      alertTier: 'valid',
      daysUntilExpiry: null,
    };
  }
  const parsed = new Date(expiryDate);
  if (Number.isNaN(parsed.getTime())) {
    return { status: 'Pending Verification', alertTier: 'valid', daysUntilExpiry: null };
  }
  const now = new Date();
  const startToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startExp = Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
  const diffDays = Math.floor((startExp - startToday) / MS_PER_DAY);

  if (diffDays < 0) return { status: 'Expired', alertTier: 'expired', daysUntilExpiry: diffDays };
  if (diffDays <= 7) return { status: 'Expiring Soon', alertTier: 'within_7_days', daysUntilExpiry: diffDays };
  if (diffDays <= 30) return { status: 'Expiring Soon', alertTier: 'within_30_days', daysUntilExpiry: diffDays };
  if (diffDays <= 60) {
    return {
      status: verificationStatus === 'Pending Verification' ? 'Pending Verification' : 'Valid',
      alertTier: 'within_60_days',
      daysUntilExpiry: diffDays,
    };
  }
  return {
    status: verificationStatus === 'Pending Verification' ? 'Pending Verification' : 'Valid',
    alertTier: 'valid',
    daysUntilExpiry: diffDays,
  };
}

function labelForScore(score: number): ReadinessLabel {
  if (score >= 100) return 'Checklist Complete';
  if (score >= 70) return 'Almost Ready';
  if (score >= 40) return 'In Progress';
  return 'Needs Attention';
}

interface StaticStore {
  currentUser: UserProfile | null;
  trips: Array<Omit<TripRecord, 'readiness' | 'travellerCount' | 'daysUntilDeparture'>>;
  travellers: TravellerRecord[];
  documents: DocumentRecord[];
  checklist: ChecklistItemRecord[];
  bookings: BookingRecord[];
  activities: ActivityRecord[];
  readNotifs: Set<string>;
}

function createInitialStore(): StaticStore {
  const sgTripId = 'demo_sg_trip';
  const chiTripId = 'demo_chi_trip';
  const vanTripId = 'demo_van_trip';
  const alexId = 'demo_trav_alex';
  const sarahId = 'demo_trav_sarah';
  const chiAlexId = 'demo_trav_chialex';

  return {
    currentUser: null,
    trips: [
      {
        _id: sgTripId,
        tripName: 'Singapore Family Vacation',
        destinationCountry: 'Singapore',
        destinationCity: 'Singapore',
        departureDate: offsetIso(24),
        returnDate: offsetIso(33),
        purpose: 'Tourism',
        travelType: 'International',
        status: 'Preparing',
        notes:
          'Demonstration trip data (Static GitHub Pages Preview). Connect a MongoDB + Express backend via VITE_API_BASE_URL for multi-device cloud persistence.',
        isDemoData: true,
      },
      {
        _id: chiTripId,
        tripName: 'Chicago Product Summit',
        destinationCountry: 'United States',
        destinationCity: 'Chicago',
        departureDate: offsetIso(52),
        returnDate: offsetIso(55),
        purpose: 'Business',
        travelType: 'Domestic',
        status: 'Planning',
        notes: 'Demonstration trip data. Hotel booking still pending confirmation.',
        isDemoData: true,
      },
      {
        _id: vanTripId,
        tripName: 'Vancouver Autumn Retreat',
        destinationCountry: 'Canada',
        destinationCity: 'Vancouver',
        departureDate: offsetIso(-45),
        returnDate: offsetIso(-40),
        purpose: 'Family',
        travelType: 'International',
        status: 'Completed',
        notes: 'Demonstration completed trip record.',
        isDemoData: true,
      },
    ],
    travellers: [
      {
        _id: alexId,
        tripId: sgTripId,
        fullName: 'Alex Johnson',
        dateOfBirth: '1988-04-14T00:00:00.000Z',
        nationality: 'United States',
        passportNumberMasked: '•••••••1403',
        hasPassportNumber: true,
        passportExpiryDate: offsetIso(540),
        relationship: 'Self',
        contactInfo: '+1 (415) 555-0148',
      },
      {
        _id: sarahId,
        tripId: sgTripId,
        fullName: 'Sarah Johnson',
        dateOfBirth: '1990-09-22T00:00:00.000Z',
        nationality: 'United States',
        passportNumberMasked: '•••••••9821',
        hasPassportNumber: true,
        passportExpiryDate: offsetIso(18),
        relationship: 'Spouse',
        contactInfo: '+1 (415) 555-0192',
      },
      {
        _id: chiAlexId,
        tripId: chiTripId,
        fullName: 'Alex Johnson',
        dateOfBirth: '1988-04-14T00:00:00.000Z',
        nationality: 'United States',
        passportNumberMasked: '•••••••1403',
        hasPassportNumber: true,
        passportExpiryDate: offsetIso(540),
        relationship: 'Self',
        contactInfo: '+1 (415) 555-0148',
      },
    ],
    documents: [
      {
        _id: 'demo_doc_1',
        tripId: sgTripId,
        travellerId: alexId,
        documentName: 'Alex Johnson – US Passport',
        documentType: 'Passport',
        documentNumberMasked: '•••••••1403',
        hasDocumentNumber: true,
        issueDate: offsetIso(-1200),
        expiryDate: offsetIso(540),
        hasFile: false,
        isMissing: false,
        verificationStatus: 'Verified',
        ...evalExpiry(offsetIso(540), false, 'Verified'),
        notes: 'Valid well beyond return date.',
      },
      {
        _id: 'demo_doc_2',
        tripId: sgTripId,
        travellerId: sarahId,
        documentName: 'Sarah Johnson – US Passport',
        documentType: 'Passport',
        documentNumberMasked: '•••••••9821',
        hasDocumentNumber: true,
        issueDate: offsetIso(-3630),
        expiryDate: offsetIso(18),
        hasFile: false,
        isMissing: false,
        verificationStatus: 'Verified',
        ...evalExpiry(offsetIso(18), false, 'Verified'),
        notes: 'Approaching expiry within 30 days — urgent renewal required.',
      },
      {
        _id: 'demo_doc_3',
        tripId: sgTripId,
        travellerId: alexId,
        documentName: 'Global Multi-Trip Travel Insurance',
        documentType: 'Travel Insurance',
        documentNumberMasked: '•••••••••8241',
        hasDocumentNumber: true,
        issueDate: offsetIso(-380),
        expiryDate: offsetIso(-12),
        hasFile: false,
        isMissing: false,
        verificationStatus: 'Verified',
        ...evalExpiry(offsetIso(-12), false, 'Verified'),
        notes: 'Previous annual policy expired — renew before departure.',
      },
      {
        _id: 'demo_doc_4',
        tripId: sgTripId,
        travellerId: sarahId,
        documentName: 'International Driving Permit',
        documentType: 'Driving Licence',
        documentNumberMasked: '••••••1029',
        hasDocumentNumber: true,
        issueDate: offsetIso(-315),
        expiryDate: offsetIso(48),
        hasFile: false,
        isMissing: false,
        verificationStatus: 'Verified',
        ...evalExpiry(offsetIso(48), false, 'Verified'),
        notes: 'Expires within 60 days.',
      },
      {
        _id: 'demo_doc_5',
        tripId: sgTripId,
        travellerId: sarahId,
        documentName: 'Sarah Johnson – Travel Insurance Policy',
        documentType: 'Travel Insurance',
        documentNumberMasked: '',
        hasDocumentNumber: false,
        hasFile: false,
        isMissing: true,
        verificationStatus: 'Pending Verification',
        ...evalExpiry(null, true, 'Pending Verification'),
        notes: 'Not yet purchased or attached.',
      },
      {
        _id: 'demo_doc_6',
        tripId: chiTripId,
        travellerId: chiAlexId,
        documentName: 'California REAL ID Driver Licence',
        documentType: 'National ID',
        documentNumberMasked: '•••••••1042',
        hasDocumentNumber: true,
        issueDate: offsetIso(-900),
        expiryDate: offsetIso(6),
        hasFile: false,
        isMissing: false,
        verificationStatus: 'Verified',
        ...evalExpiry(offsetIso(6), false, 'Verified'),
        notes: 'Expiring within 7 days.',
      },
    ],
    checklist: [
      {
        _id: 'demo_chk_1',
        tripId: sgTripId,
        travellerId: alexId,
        itemName: 'Valid passport (Alex Johnson)',
        category: 'Passport',
        description: 'Suggested check: Confirm passport validity meets Singapore entry rules.',
        isRequired: true,
        isCompleted: true,
        dueDate: offsetIso(10),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_2',
        tripId: sgTripId,
        travellerId: sarahId,
        itemName: 'Valid passport (Sarah Johnson)',
        category: 'Passport',
        description: 'Suggested check: Renew passport before travel; verify officially.',
        isRequired: true,
        isCompleted: false,
        dueDate: offsetIso(7),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_3',
        tripId: sgTripId,
        travellerId: null,
        itemName: 'Visa information checked',
        category: 'Visa',
        description: 'Suggested check: Verify official visa-free or arrival card rules.',
        isRequired: true,
        isCompleted: true,
        dueDate: offsetIso(14),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_4',
        tripId: sgTripId,
        travellerId: null,
        itemName: 'Flight booking confirmation',
        category: 'Flight Ticket',
        description: 'Suggested check: Store airline itinerary and e-ticket reference.',
        isRequired: true,
        isCompleted: true,
        dueDate: offsetIso(14),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_5',
        tripId: sgTripId,
        travellerId: null,
        itemName: 'Hotel confirmation',
        category: 'Hotel Confirmation',
        description: 'Suggested check: Save Marina Bay hotel reservation.',
        isRequired: true,
        isCompleted: true,
        dueDate: offsetIso(14),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_6',
        tripId: sgTripId,
        travellerId: null,
        itemName: 'Travel insurance active for all travellers',
        category: 'Travel Insurance',
        description: 'Suggested check: Renew expired policy and add coverage.',
        isRequired: true,
        isCompleted: false,
        dueDate: offsetIso(10),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_7',
        tripId: sgTripId,
        travellerId: null,
        itemName: 'Return ticket verified',
        category: 'Return Ticket',
        description: 'Suggested check: Keep proof of return flight accessible.',
        isRequired: true,
        isCompleted: true,
        dueDate: offsetIso(14),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_8',
        tripId: chiTripId,
        travellerId: chiAlexId,
        itemName: 'Government-issued photo ID (Alex Johnson)',
        category: 'National ID',
        description: 'Suggested check: REAL ID compliant ID for domestic TSA check-in.',
        isRequired: true,
        isCompleted: false,
        dueDate: offsetIso(40),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_9',
        tripId: chiTripId,
        travellerId: null,
        itemName: 'Transport booking confirmation',
        category: 'Flight Ticket',
        description: 'Suggested check: Confirm round-trip domestic airfare.',
        isRequired: true,
        isCompleted: true,
        dueDate: offsetIso(42),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_10',
        tripId: chiTripId,
        travellerId: null,
        itemName: 'Accommodation confirmation',
        category: 'Hotel Confirmation',
        description: 'Suggested check: Book downtown hotel near conference venue.',
        isRequired: true,
        isCompleted: false,
        dueDate: offsetIso(42),
        isCustom: false,
        isSuggested: true,
      },
      {
        _id: 'demo_chk_11',
        tripId: vanTripId,
        travellerId: null,
        itemName: 'Valid passport verified',
        category: 'Passport',
        description: 'Suggested check completed.',
        isRequired: true,
        isCompleted: true,
        isCustom: false,
        isSuggested: true,
      },
    ],
    bookings: [
      {
        _id: 'demo_bk_1',
        tripId: sgTripId,
        bookingType: 'Flight',
        providerName: 'Singapore Airlines (SQ 31 / SQ 32)',
        confirmationNumber: 'SQ7K9M',
        bookingDate: offsetIso(-20),
        travelDate: offsetIso(24),
        referenceDetails: 'SFO → SIN Non-stop, Terminal 3 Arrival',
        status: 'Confirmed',
      },
      {
        _id: 'demo_bk_2',
        tripId: sgTripId,
        bookingType: 'Hotel',
        providerName: 'Parkroyal Collection Marina Bay',
        confirmationNumber: 'PRC-884210',
        bookingDate: offsetIso(-18),
        travelDate: offsetIso(24),
        referenceDetails: 'Check-in 3:00 PM · 9 nights · Breakfast included',
        status: 'Confirmed',
      },
      {
        _id: 'demo_bk_3',
        tripId: chiTripId,
        bookingType: 'Flight',
        providerName: 'United Airlines (UA 642)',
        confirmationNumber: 'UA92PX',
        bookingDate: offsetIso(-5),
        travelDate: offsetIso(52),
        referenceDetails: 'SFO → ORD Economy Plus',
        status: 'Confirmed',
      },
    ],
    activities: [
      {
        _id: 'demo_act_1',
        tripId: sgTripId,
        action: 'Trip Created',
        description: 'Created demonstration trip "Singapore Family Vacation" to Singapore.',
        createdAt: new Date().toISOString(),
      },
      {
        _id: 'demo_act_2',
        tripId: sgTripId,
        action: 'Traveller Added',
        description: 'Added travellers Alex Johnson and Sarah Johnson.',
        createdAt: new Date().toISOString(),
      },
      {
        _id: 'demo_act_3',
        tripId: chiTripId,
        action: 'Trip Created',
        description: 'Created demonstration trip "Chicago Product Summit" to Chicago, United States.',
        createdAt: new Date().toISOString(),
      },
    ],
    readNotifs: new Set<string>(),
  };
}

const store: StaticStore = createInitialStore();

function computeReadiness(tripId: string): ReadinessSummary {
  const trip = store.trips.find((t) => t._id === tripId);
  const items = store.checklist.filter((c) => c.tripId === tripId);
  const docs = store.documents
    .filter((d) => d.tripId === tripId)
    .map((d) => ({ ...d, ...evalExpiry(d.expiryDate, d.isMissing, d.verificationStatus) }));
  const bks = store.bookings.filter((b) => b.tripId === tripId && b.status !== 'Cancelled');

  const req = items.filter((i) => i.isRequired);
  const done = req.filter((i) => i.isCompleted).length;
  const score = req.length === 0 ? 0 : Math.round((done / req.length) * 100);

  const missingExpectedBookings: string[] = [];
  if (trip && trip.status !== 'Completed' && trip.status !== 'Cancelled') {
    const hasFlight = bks.some((b) => b.bookingType === 'Flight');
    const hasTransport = bks.some((b) => ['Flight', 'Train', 'Bus'].includes(b.bookingType));
    const hasHotel = bks.some((b) => b.bookingType === 'Hotel');
    if (trip.travelType === 'International') {
      if (!hasFlight) missingExpectedBookings.push('Flight');
    } else if (!hasTransport) {
      missingExpectedBookings.push('Transport (Flight/Train/Bus)');
    }
    if (!hasHotel) missingExpectedBookings.push('Accommodation (Hotel)');
  }

  return {
    score,
    label: labelForScore(score),
    totalRequired: req.length,
    completedRequired: done,
    pendingRequired: req.length - done,
    totalItems: items.length,
    completedItems: items.filter((i) => i.isCompleted).length,
    missingDocumentsCount: docs.filter((d) => d.status === 'Missing').length,
    expiredDocumentsCount: docs.filter((d) => d.status === 'Expired').length,
    expiringSoonCount: docs.filter((d) => d.status === 'Expiring Soon').length,
    missingExpectedBookings,
    isReady:
      score === 100 &&
      docs.every((d) => d.status !== 'Expired' && d.status !== 'Missing') &&
      missingExpectedBookings.length === 0,
  };
}

function enrichTrip(t: StaticStore['trips'][number]): TripRecord {
  const daysUntilDeparture = Math.ceil(
    (new Date(t.departureDate).getTime() - Date.now()) / MS_PER_DAY
  );
  return {
    ...t,
    daysUntilDeparture,
    travellerCount: store.travellers.filter((tr) => tr.tripId === t._id).length,
    documentCount: store.documents.filter((d) => d.tripId === t._id).length,
    bookingCount: store.bookings.filter((b) => b.tripId === t._id).length,
    readiness: computeReadiness(t._id),
  };
}

function enrichDoc(d: DocumentRecord): DocumentRecord {
  const trip = store.trips.find((t) => t._id === d.tripId);
  const trav = d.travellerId ? store.travellers.find((tr) => tr._id === d.travellerId) : undefined;
  return {
    ...d,
    tripName: trip?.tripName,
    travellerName: trav?.fullName,
    ...evalExpiry(d.expiryDate, d.isMissing, d.verificationStatus),
  };
}

function buildNotifications(): NotificationRecord[] {
  const activeTripIds = new Set(
    store.trips
      .filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled')
      .map((t) => t._id)
  );
  const list: NotificationRecord[] = [];
  for (const rawDoc of store.documents) {
    if (!activeTripIds.has(rawDoc.tripId)) continue;
    const d = enrichDoc(rawDoc);
    if (d.alertTier === 'valid') continue;
    const id = `notif_${d._id}_${d.alertTier}`;
    const typeMap: Record<string, NotificationRecord['notificationType']> = {
      expired: 'expired',
      within_7_days: 'expiring_7',
      within_30_days: 'expiring_30',
      within_60_days: 'expiring_60',
      missing: 'missing_document',
    };
    list.push({
      _id: id,
      tripId: d.tripId,
      tripName: d.tripName,
      travellerId: d.travellerId,
      travellerName: d.travellerName,
      title:
        d.alertTier === 'expired'
          ? `Expired Document: ${d.documentName}`
          : d.alertTier === 'missing'
            ? `Missing Document: ${d.documentName}`
            : `Expiring Document: ${d.documentName}`,
      message:
        d.alertTier === 'missing'
          ? `${d.documentType} is marked missing for "${d.tripName}".`
          : `${d.documentType} on "${d.tripName}" (${d.daysUntilExpiry !== null && d.daysUntilExpiry < 0 ? `expired ${Math.abs(d.daysUntilExpiry)}d ago` : `expires in ${d.daysUntilExpiry}d`}).`,
      notificationType: typeMap[d.alertTier] || 'info',
      isRead: store.readNotifs.has(id),
      createdAt: new Date().toISOString(),
    });
  }
  return list;
}

export const staticFallbackApi = {
  auth: {
    async register(payload: { name: string; email: string }): Promise<{ token: string; user: UserProfile }> {
      store.currentUser = {
        _id: uid('user'),
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        createdAt: new Date().toISOString(),
      };
      return { token: 'static-preview-token', user: store.currentUser };
    },
    async login(payload: { email: string }): Promise<{ token: string; user: UserProfile }> {
      store.currentUser = {
        _id: 'demo_user_alex',
        name: payload.email.toLowerCase().includes('alex') ? 'Alex Johnson' : payload.email.split('@')[0],
        email: payload.email.trim().toLowerCase(),
        createdAt: new Date().toISOString(),
      };
      return { token: 'static-preview-token', user: store.currentUser };
    },
    async logout(): Promise<void> {
      store.currentUser = null;
    },
    async me(): Promise<{ token?: string; user: UserProfile }> {
      if (!store.currentUser) throw new Error('Not signed in');
      return { token: 'static-preview-token', user: store.currentUser };
    },
  },
  dashboard: {
    async getStats(): Promise<DashboardStatsResponse> {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const docs = store.documents.map(enrichDoc);
      const upcoming = store.trips.filter(
        (t) =>
          new Date(t.departureDate) >= todayStart &&
          t.status !== 'Completed' &&
          t.status !== 'Cancelled'
      );
      const expiredCount = docs.filter((d) => d.status === 'Expired').length;
      const expiring30Count = docs.filter(
        (d) => d.alertTier === 'within_7_days' || d.alertTier === 'within_30_days'
      ).length;
      const expiring60Count = docs.filter((d) => d.alertTier === 'within_60_days').length;
      const missingDocsCount = docs.filter((d) => d.status === 'Missing').length;
      const validDocsCount = docs.filter((d) => d.status === 'Valid' && d.alertTier === 'valid').length;
      const pendingChecklistCount = store.checklist.filter((c) => c.isRequired && !c.isCompleted).length;

      return {
        stats: {
          totalTrips: store.trips.length,
          upcomingTrips: upcoming.length,
          documentsPending: missingDocsCount + pendingChecklistCount,
          documentsExpiringSoon: expiredCount + expiring30Count + expiring60Count,
          missingDocsCount,
          expiredCount,
          expiring30Count,
          expiring60Count,
          validDocsCount,
          pendingChecklistCount,
        },
        documentStatusBreakdown: [
          { name: 'Valid', value: validDocsCount, color: '#16A34A' },
          { name: 'Expiring ≤30d', value: expiring30Count, color: '#EA580C' },
          { name: 'Expiring ≤60d', value: expiring60Count, color: '#D97706' },
          { name: 'Expired', value: expiredCount, color: '#DC2626' },
          { name: 'Missing', value: missingDocsCount, color: '#64748B' },
        ],
        readinessByTrip: store.trips
          .filter((t) => t.status !== 'Cancelled')
          .slice(0, 6)
          .map((t) => {
            const r = computeReadiness(t._id);
            return {
              tripId: t._id,
              tripName: t.tripName,
              score: r.score,
              completed: r.completedRequired,
              pending: r.pendingRequired,
            };
          }),
        recentActivity: store.activities.slice(0, 12),
      };
    },
    async getUpcomingTrips(): Promise<TripRecord[]> {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      return store.trips
        .filter(
          (t) =>
            new Date(t.departureDate) >= todayStart &&
            t.status !== 'Completed' &&
            t.status !== 'Cancelled'
        )
        .map(enrichTrip);
    },
    async getAlerts(): Promise<DashboardAlertsResponse> {
      const activeIds = new Set(
        store.trips
          .filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled')
          .map((t) => t._id)
      );
      const docs = store.documents.filter((d) => activeIds.has(d.tripId)).map(enrichDoc);
      return {
        expired: docs.filter((d) => d.alertTier === 'expired'),
        within7Days: docs.filter((d) => d.alertTier === 'within_7_days'),
        within30Days: docs.filter(
          (d) => d.alertTier === 'within_7_days' || d.alertTier === 'within_30_days'
        ),
        within60Days: docs.filter((d) => d.alertTier === 'within_60_days'),
        missing: docs.filter((d) => d.alertTier === 'missing'),
      };
    },
  },
  trips: {
    async list(params?: { search?: string; status?: string; timeframe?: string }) {
      let list = store.trips.map(enrichTrip);
      if (params?.status && params.status !== 'All') {
        list = list.filter((t) => t.status === params.status);
      }
      if (params?.timeframe === 'upcoming') {
        list = list.filter(
          (t) => new Date(t.departureDate) >= new Date() && t.status !== 'Completed' && t.status !== 'Cancelled'
        );
      } else if (params?.timeframe === 'completed') {
        list = list.filter((t) => t.status === 'Completed');
      }
      if (params?.search) {
        const q = params.search.toLowerCase();
        list = list.filter(
          (t) =>
            t.tripName.toLowerCase().includes(q) ||
            t.destinationCity.toLowerCase().includes(q) ||
            t.destinationCountry.toLowerCase().includes(q)
        );
      }
      return {
        trips: list,
        pagination: { page: 1, limit: 20, total: list.length, totalPages: 1 },
      };
    },
    async getById(id: string): Promise<TripDetailResponse> {
      const raw = store.trips.find((t) => t._id === id);
      if (!raw) throw new Error('Trip not found');
      const docs = store.documents.filter((d) => d.tripId === id).map(enrichDoc);
      const items = store.checklist.filter((c) => c.tripId === id);
      const travs = store.travellers
        .filter((tr) => tr.tripId === id)
        .map((tr) => {
          const tItems = items.filter((c) => c.travellerId === tr._id && c.isRequired);
          const done = tItems.filter((c) => c.isCompleted).length;
          const tDocs = docs.filter((d) => d.travellerId === tr._id);
          return {
            ...tr,
            readinessScore: tItems.length === 0 ? 0 : Math.round((done / tItems.length) * 100),
            completedRequired: done,
            totalRequired: tItems.length,
            documentSummary: {
              total: tDocs.length,
              valid: tDocs.filter((d) => d.status === 'Valid').length,
              expiringSoon: tDocs.filter((d) => d.status === 'Expiring Soon').length,
              expired: tDocs.filter((d) => d.status === 'Expired').length,
              missing: tDocs.filter((d) => d.status === 'Missing').length,
            },
          };
        });
      const travNames = new Map(travs.map((t) => [t._id, t.fullName]));
      return {
        trip: enrichTrip(raw),
        travellers: travs,
        documents: docs,
        checklist: items.map((c) => ({
          ...c,
          travellerName: c.travellerId ? travNames.get(c.travellerId) : undefined,
        })),
        bookings: store.bookings.filter((b) => b.tripId === id),
        activities: store.activities.filter((a) => a.tripId === id),
      };
    },
    async create(payload: Record<string, any>): Promise<TripRecord> {
      const id = uid('trip');
      const raw: StaticStore['trips'][number] = {
        _id: id,
        tripName: String(payload.tripName),
        destinationCountry: String(payload.destinationCountry),
        destinationCity: String(payload.destinationCity),
        departureDate: new Date(payload.departureDate).toISOString(),
        returnDate: new Date(payload.returnDate).toISOString(),
        purpose: payload.purpose || 'Tourism',
        travelType: payload.travelType || 'International',
        status: payload.status || 'Planning',
        notes: payload.notes || '',
      };
      store.trips.unshift(raw);
      store.checklist.push(
        {
          _id: uid('chk'),
          tripId: id,
          travellerId: null,
          itemName: 'Flight / transport booking confirmation',
          category: 'Flight Ticket',
          description: 'Suggested check: Store confirmed transport itinerary.',
          isRequired: true,
          isCompleted: false,
          isCustom: false,
          isSuggested: true,
        },
        {
          _id: uid('chk'),
          tripId: id,
          travellerId: null,
          itemName: 'Accommodation confirmation',
          category: 'Hotel Confirmation',
          description: 'Suggested check: Store hotel reservation voucher.',
          isRequired: true,
          isCompleted: false,
          isCustom: false,
          isSuggested: true,
        }
      );
      store.activities.unshift({
        _id: uid('act'),
        tripId: id,
        action: 'Trip Created',
        description: `Created trip "${raw.tripName}" to ${raw.destinationCity}, ${raw.destinationCountry}.`,
        createdAt: new Date().toISOString(),
      });
      return enrichTrip(raw);
    },
    async update(id: string, payload: Record<string, any>): Promise<TripRecord> {
      const idx = store.trips.findIndex((t) => t._id === id);
      if (idx === -1) throw new Error('Trip not found');
      store.trips[idx] = { ...store.trips[idx], ...payload };
      return enrichTrip(store.trips[idx]);
    },
    async remove(id: string): Promise<void> {
      store.trips = store.trips.filter((t) => t._id !== id);
      store.travellers = store.travellers.filter((t) => t.tripId !== id);
      store.documents = store.documents.filter((d) => d.tripId !== id);
      store.checklist = store.checklist.filter((c) => c.tripId !== id);
      store.bookings = store.bookings.filter((b) => b.tripId !== id);
    },
  },
  travellers: {
    async list(tripId: string): Promise<TravellerRecord[]> {
      return store.travellers.filter((t) => t.tripId === tripId);
    },
    async create(tripId: string, payload: Record<string, any>): Promise<TravellerRecord> {
      const t: TravellerRecord = {
        _id: uid('trav'),
        tripId,
        fullName: String(payload.fullName),
        dateOfBirth: payload.dateOfBirth || null,
        nationality: String(payload.nationality),
        passportNumberMasked: maskNumber(payload.passportNumber),
        hasPassportNumber: Boolean(payload.passportNumber),
        passportExpiryDate: payload.passportExpiryDate || null,
        relationship: payload.relationship || 'Companion',
        contactInfo: payload.contactInfo || '',
      };
      store.travellers.push(t);
      store.checklist.push({
        _id: uid('chk'),
        tripId,
        travellerId: t._id,
        itemName: `Valid ID / passport (${t.fullName})`,
        category: 'Passport',
        description: 'Suggested check: Confirm valid identity/passport rules.',
        isRequired: true,
        isCompleted: false,
        isCustom: false,
        isSuggested: true,
      });
      return t;
    },
    async update(id: string, payload: Record<string, any>): Promise<TravellerRecord> {
      const idx = store.travellers.findIndex((t) => t._id === id);
      if (idx === -1) throw new Error('Traveller not found');
      store.travellers[idx] = { ...store.travellers[idx], ...payload };
      return store.travellers[idx];
    },
    async remove(id: string): Promise<void> {
      store.travellers = store.travellers.filter((t) => t._id !== id);
      store.checklist = store.checklist.filter((c) => c.travellerId !== id);
      store.documents = store.documents.filter((d) => d.travellerId !== id);
    },
  },
  documents: {
    async listAll(params?: { status?: string; search?: string; tripId?: string }): Promise<DocumentRecord[]> {
      let list = store.documents.map(enrichDoc);
      if (params?.tripId && params.tripId !== 'all') {
        list = list.filter((d) => d.tripId === params.tripId);
      }
      if (params?.status && params.status !== 'All') {
        list = list.filter((d) =>
          params.status === 'Expiring Soon'
            ? d.status === 'Expiring Soon' || d.alertTier === 'within_60_days'
            : d.status === params.status
        );
      }
      if (params?.search) {
        const q = params.search.toLowerCase();
        list = list.filter(
          (d) =>
            d.documentName.toLowerCase().includes(q) ||
            d.documentType.toLowerCase().includes(q) ||
            (d.tripName || '').toLowerCase().includes(q)
        );
      }
      return list;
    },
    async listByTrip(tripId: string): Promise<DocumentRecord[]> {
      return store.documents.filter((d) => d.tripId === tripId).map(enrichDoc);
    },
    async create(tripId: string, payload: Record<string, any>): Promise<DocumentRecord> {
      const doc: DocumentRecord = {
        _id: uid('doc'),
        tripId,
        travellerId: payload.travellerId || null,
        documentName: String(payload.documentName),
        documentType: (payload.documentType || 'Other Documents') as DocumentType,
        documentNumberMasked: maskNumber(payload.documentNumber),
        hasDocumentNumber: Boolean(payload.documentNumber),
        issueDate: payload.issueDate || null,
        expiryDate: payload.expiryDate || null,
        hasFile: false,
        isMissing: Boolean(payload.isMissing),
        verificationStatus: payload.verificationStatus || 'Verified',
        ...evalExpiry(payload.expiryDate, Boolean(payload.isMissing), payload.verificationStatus),
        notes: payload.notes || '',
      };
      store.documents.unshift(doc);
      return enrichDoc(doc);
    },
    async update(id: string, payload: Record<string, any>): Promise<DocumentRecord> {
      const idx = store.documents.findIndex((d) => d._id === id);
      if (idx === -1) throw new Error('Document not found');
      store.documents[idx] = { ...store.documents[idx], ...payload };
      return enrichDoc(store.documents[idx]);
    },
    async remove(id: string): Promise<void> {
      store.documents = store.documents.filter((d) => d._id !== id);
    },
    async uploadFile(id: string, file: File): Promise<DocumentRecord> {
      const idx = store.documents.findIndex((d) => d._id === id);
      if (idx === -1) throw new Error('Document not found');
      store.documents[idx] = {
        ...store.documents[idx],
        hasFile: true,
        isMissing: false,
        originalFileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      };
      return enrichDoc(store.documents[idx]);
    },
  },
  checklist: {
    async list(tripId: string) {
      return {
        items: store.checklist.filter((c) => c.tripId === tripId),
        readiness: computeReadiness(tripId),
      };
    },
    async create(tripId: string, payload: Record<string, any>) {
      const item: ChecklistItemRecord = {
        _id: uid('chk'),
        tripId,
        travellerId: payload.travellerId || null,
        itemName: String(payload.itemName),
        category: payload.category || 'Other Documents',
        description: payload.description || '',
        isRequired: payload.isRequired !== undefined ? Boolean(payload.isRequired) : true,
        isCompleted: false,
        dueDate: payload.dueDate || null,
        isCustom: true,
        isSuggested: false,
      };
      store.checklist.push(item);
      return { item, readiness: computeReadiness(tripId) };
    },
    async update(id: string, payload: Record<string, any>) {
      const idx = store.checklist.findIndex((c) => c._id === id);
      if (idx === -1) throw new Error('Checklist item not found');
      store.checklist[idx] = { ...store.checklist[idx], ...payload };
      return { item: store.checklist[idx], readiness: computeReadiness(store.checklist[idx].tripId) };
    },
    async remove(id: string) {
      const target = store.checklist.find((c) => c._id === id);
      store.checklist = store.checklist.filter((c) => c._id !== id);
      return { readiness: target ? computeReadiness(target.tripId) : undefined };
    },
  },
  bookings: {
    async listAll(): Promise<BookingRecord[]> {
      return store.bookings.map((b) => {
        const trip = store.trips.find((t) => t._id === b.tripId);
        return {
          ...b,
          tripName: trip?.tripName,
          destination: trip ? `${trip.destinationCity}, ${trip.destinationCountry}` : '',
        };
      });
    },
    async listByTrip(tripId: string) {
      return {
        bookings: store.bookings.filter((b) => b.tripId === tripId),
        missingExpectedBookings: computeReadiness(tripId).missingExpectedBookings,
      };
    },
    async create(tripId: string, payload: Record<string, any>) {
      const bk: BookingRecord = {
        _id: uid('bk'),
        tripId,
        bookingType: payload.bookingType || 'Flight',
        providerName: String(payload.providerName),
        confirmationNumber: payload.confirmationNumber || '',
        bookingDate: payload.bookingDate || null,
        travelDate: payload.travelDate || null,
        referenceDetails: payload.referenceDetails || '',
        status: payload.status || 'Confirmed',
      };
      store.bookings.push(bk);
      return { booking: bk, missingExpectedBookings: computeReadiness(tripId).missingExpectedBookings };
    },
    async update(id: string, payload: Record<string, any>): Promise<BookingRecord> {
      const idx = store.bookings.findIndex((b) => b._id === id);
      if (idx === -1) throw new Error('Booking not found');
      store.bookings[idx] = { ...store.bookings[idx], ...payload };
      return store.bookings[idx];
    },
    async remove(id: string): Promise<void> {
      store.bookings = store.bookings.filter((b) => b._id !== id);
    },
  },
  notifications: {
    async list() {
      const notifications = buildNotifications();
      return { notifications, unreadCount: notifications.filter((n) => !n.isRead).length };
    },
    async markRead(id: string) {
      store.readNotifs.add(id);
    },
    async markAllRead() {
      for (const n of buildNotifications()) store.readNotifs.add(n._id);
    },
  },
};
