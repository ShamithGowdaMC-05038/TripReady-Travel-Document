export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export type TripPurpose = 'Tourism' | 'Business' | 'Education' | 'Family' | 'Other';
export type TravelType = 'Domestic' | 'International';
export type TripStatus = 'Planning' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled';

export type DocumentStatus =
  | 'Valid'
  | 'Expiring Soon'
  | 'Expired'
  | 'Missing'
  | 'Pending Verification';

export type ExpiryAlertTier =
  | 'expired'
  | 'within_7_days'
  | 'within_30_days'
  | 'within_60_days'
  | 'valid'
  | 'missing';

export type ReadinessLabel =
  | 'Needs Attention'
  | 'In Progress'
  | 'Almost Ready'
  | 'Checklist Complete';

export interface ReadinessSummary {
  score: number;
  label: ReadinessLabel;
  totalRequired: number;
  completedRequired: number;
  pendingRequired: number;
  totalItems: number;
  completedItems: number;
  missingDocumentsCount: number;
  expiredDocumentsCount: number;
  expiringSoonCount: number;
  missingExpectedBookings: string[];
  isReady: boolean;
}

export interface TripRecord {
  _id: string;
  tripName: string;
  destinationCountry: string;
  destinationCity: string;
  departureDate: string;
  returnDate: string;
  purpose: TripPurpose;
  travelType: TravelType;
  status: TripStatus;
  notes?: string;
  isDemoData?: boolean;
  daysUntilDeparture?: number;
  travellerCount: number;
  documentCount?: number;
  bookingCount?: number;
  readiness: ReadinessSummary;
  createdAt?: string;
}

export interface TravellerRecord {
  _id: string;
  tripId: string;
  fullName: string;
  dateOfBirth?: string | null;
  nationality: string;
  passportNumberMasked: string;
  hasPassportNumber: boolean;
  passportExpiryDate?: string | null;
  relationship: string;
  contactInfo?: string;
  readinessScore?: number;
  completedRequired?: number;
  totalRequired?: number;
  documentSummary?: {
    total: number;
    valid: number;
    expiringSoon: number;
    expired: number;
    missing: number;
  };
}

export const DOCUMENT_TYPES = [
  'Passport',
  'Visa',
  'National ID',
  'Travel Insurance',
  'Flight Ticket',
  'Hotel Confirmation',
  'Return Ticket',
  'Vaccination Certificate',
  'Driving Licence',
  'Other Documents',
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export interface DocumentRecord {
  _id: string;
  tripId: string;
  tripName?: string;
  travellerId: string | null;
  travellerName?: string;
  documentName: string;
  documentType: DocumentType;
  documentNumberMasked: string;
  hasDocumentNumber: boolean;
  issueDate?: string | null;
  expiryDate?: string | null;
  hasFile: boolean;
  originalFileName?: string;
  mimeType?: string;
  fileSize?: number;
  isMissing: boolean;
  verificationStatus: 'Verified' | 'Pending Verification';
  status: DocumentStatus;
  alertTier: ExpiryAlertTier;
  daysUntilExpiry: number | null;
  notes?: string;
  createdAt?: string;
}

export interface ChecklistItemRecord {
  _id: string;
  tripId: string;
  travellerId: string | null;
  travellerName?: string;
  itemName: string;
  category: string;
  description?: string;
  isRequired: boolean;
  isCompleted: boolean;
  dueDate?: string | null;
  isCustom: boolean;
  isSuggested: boolean;
}

export const BOOKING_TYPES = [
  'Flight',
  'Hotel',
  'Train',
  'Bus',
  'Car Rental',
  'Other',
] as const;

export type BookingType = (typeof BOOKING_TYPES)[number];
export type BookingStatus = 'Confirmed' | 'Pending' | 'Cancelled';

export interface BookingRecord {
  _id: string;
  tripId: string;
  tripName?: string;
  destination?: string;
  bookingType: BookingType;
  providerName: string;
  confirmationNumber?: string;
  bookingDate?: string | null;
  travelDate?: string | null;
  referenceDetails?: string;
  documentId?: string | null;
  status: BookingStatus;
}

export interface ActivityRecord {
  _id: string;
  tripId?: string | null;
  tripName?: string;
  action: string;
  description: string;
  createdAt: string;
}

export interface NotificationRecord {
  _id: string;
  tripId?: string | null;
  tripName?: string;
  travellerId?: string | null;
  travellerName?: string;
  title: string;
  message: string;
  notificationType:
    | 'expired'
    | 'expiring_7'
    | 'expiring_30'
    | 'expiring_60'
    | 'missing_document'
    | 'missing_booking'
    | 'info';
  isRead: boolean;
  createdAt: string;
}

export interface DashboardStatsResponse {
  stats: {
    totalTrips: number;
    upcomingTrips: number;
    documentsPending: number;
    documentsExpiringSoon: number;
    missingDocsCount: number;
    expiredCount: number;
    expiring30Count: number;
    expiring60Count: number;
    validDocsCount: number;
    pendingChecklistCount: number;
  };
  documentStatusBreakdown: Array<{ name: string; value: number; color: string }>;
  readinessByTrip: Array<{
    tripId: string;
    tripName: string;
    score: number;
    completed: number;
    pending: number;
  }>;
  recentActivity: ActivityRecord[];
}

export interface DashboardAlertsResponse {
  expired: DocumentRecord[];
  within7Days: DocumentRecord[];
  within30Days: DocumentRecord[];
  within60Days: DocumentRecord[];
  missing: DocumentRecord[];
}

export interface TripDetailResponse {
  trip: TripRecord;
  travellers: TravellerRecord[];
  documents: DocumentRecord[];
  checklist: ChecklistItemRecord[];
  bookings: BookingRecord[];
  activities: ActivityRecord[];
}
