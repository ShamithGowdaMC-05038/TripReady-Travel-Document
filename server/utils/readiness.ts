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

export interface ExpiryEvaluation {
  status: DocumentStatus;
  alertTier: ExpiryAlertTier;
  daysUntilExpiry: number | null;
}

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

export interface ChecklistTemplateItem {
  itemName: string;
  category: string;
  description: string;
  isRequired: boolean;
  perTraveller: boolean;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Dynamically calculates document status and alert window based on expiryDate relative to referenceDate (today).
 */
export function evaluateDocumentExpiry(
  expiryDate: Date | string | null | undefined,
  options?: {
    isMissing?: boolean;
    verificationStatus?: string;
    referenceDate?: Date;
  }
): ExpiryEvaluation {
  if (options?.isMissing) {
    return { status: 'Missing', alertTier: 'missing', daysUntilExpiry: null };
  }

  if (!expiryDate) {
    const status: DocumentStatus =
      options?.verificationStatus === 'Pending Verification'
        ? 'Pending Verification'
        : 'Valid';
    return { status, alertTier: 'valid', daysUntilExpiry: null };
  }

  const parsed = expiryDate instanceof Date ? expiryDate : new Date(expiryDate);
  if (Number.isNaN(parsed.getTime())) {
    return { status: 'Pending Verification', alertTier: 'valid', daysUntilExpiry: null };
  }

  const today = options?.referenceDate ? new Date(options.referenceDate) : new Date();
  const diffDays = Math.floor((startOfUtcDay(parsed) - startOfUtcDay(today)) / MS_PER_DAY);

  if (diffDays < 0) {
    return { status: 'Expired', alertTier: 'expired', daysUntilExpiry: diffDays };
  }
  if (diffDays <= 7) {
    return { status: 'Expiring Soon', alertTier: 'within_7_days', daysUntilExpiry: diffDays };
  }
  if (diffDays <= 30) {
    return { status: 'Expiring Soon', alertTier: 'within_30_days', daysUntilExpiry: diffDays };
  }
  if (diffDays <= 60) {
    return {
      status: options?.verificationStatus === 'Pending Verification' ? 'Pending Verification' : 'Valid',
      alertTier: 'within_60_days',
      daysUntilExpiry: diffDays,
    };
  }

  return {
    status: options?.verificationStatus === 'Pending Verification' ? 'Pending Verification' : 'Valid',
    alertTier: 'valid',
    daysUntilExpiry: diffDays,
  };
}

/**
 * Maps readiness percentage (0-100) to human-readable status label.
 */
export function getReadinessLabel(score: number): ReadinessLabel {
  if (score >= 100) return 'Checklist Complete';
  if (score >= 70) return 'Almost Ready';
  if (score >= 40) return 'In Progress';
  return 'Needs Attention';
}

/**
 * Computes Trip Readiness Score strictly from required checklist completion,
 * alongside missing/expired document counts and missing expected booking flags.
 */
export function calculateTripReadiness(params: {
  checklistItems: Array<{ isRequired: boolean; isCompleted: boolean }>;
  documents: Array<{ status: DocumentStatus; alertTier?: ExpiryAlertTier }>;
  bookings: Array<{ bookingType: string; status?: string }>;
  travelType: 'Domestic' | 'International';
  tripStatus?: string;
}): ReadinessSummary {
  const { checklistItems, documents, bookings, travelType, tripStatus } = params;

  const requiredItems = checklistItems.filter((item) => item.isRequired);
  const completedRequired = requiredItems.filter((item) => item.isCompleted).length;
  const totalRequired = requiredItems.length;
  const pendingRequired = totalRequired - completedRequired;

  const score =
    totalRequired === 0
      ? 0
      : Math.round((completedRequired / totalRequired) * 100);

  const missingDocumentsCount = documents.filter((d) => d.status === 'Missing').length;
  const expiredDocumentsCount = documents.filter((d) => d.status === 'Expired').length;
  const expiringSoonCount = documents.filter(
    (d) =>
      d.status === 'Expiring Soon' ||
      d.alertTier === 'within_7_days' ||
      d.alertTier === 'within_30_days'
  ).length;

  const activeBookings = bookings.filter((b) => b.status !== 'Cancelled');
  const hasTransportBooking = activeBookings.some((b) =>
    ['Flight', 'Train', 'Bus'].includes(b.bookingType)
  );
  const hasFlightBooking = activeBookings.some((b) => b.bookingType === 'Flight');
  const hasAccommodationBooking = activeBookings.some((b) => b.bookingType === 'Hotel');

  const missingExpectedBookings: string[] = [];
  if (tripStatus !== 'Completed' && tripStatus !== 'Cancelled') {
    if (travelType === 'International') {
      if (!hasFlightBooking) missingExpectedBookings.push('Flight');
    } else {
      if (!hasTransportBooking) missingExpectedBookings.push('Transport (Flight/Train/Bus)');
    }
    if (!hasAccommodationBooking) {
      missingExpectedBookings.push('Accommodation (Hotel)');
    }
  }

  const isReady =
    score === 100 &&
    missingDocumentsCount === 0 &&
    expiredDocumentsCount === 0 &&
    missingExpectedBookings.length === 0;

  return {
    score,
    label: getReadinessLabel(score),
    totalRequired,
    completedRequired,
    pendingRequired,
    totalItems: checklistItems.length,
    completedItems: checklistItems.filter((i) => i.isCompleted).length,
    missingDocumentsCount,
    expiredDocumentsCount,
    expiringSoonCount,
    missingExpectedBookings,
    isReady,
  };
}

/**
 * Generates suggested (non-authoritative) smart checklist items based on travelType and purpose.
 */
export function generateSmartChecklistTemplates(
  travelType: 'Domestic' | 'International',
  purpose: 'Tourism' | 'Business' | 'Education' | 'Family' | 'Other'
): ChecklistTemplateItem[] {
  const items: ChecklistTemplateItem[] = [];

  if (travelType === 'International') {
    items.push(
      {
        itemName: 'Valid passport (check validity rule)',
        category: 'Passport',
        description:
          'Suggested check: Confirm passport validity meets destination & airline rules (often 6 months beyond travel). Verify officially.',
        isRequired: true,
        perTraveller: true,
      },
      {
        itemName: 'Visa or entry authorization checked',
        category: 'Visa',
        description:
          'Suggested check: Verify visa, eVisa, or electronic travel authorization requirements directly with official government authorities.',
        isRequired: true,
        perTraveller: true,
      },
      {
        itemName: 'Flight booking confirmation',
        category: 'Flight Ticket',
        description: 'Suggested check: Keep confirmed itinerary and airline booking reference accessible.',
        isRequired: true,
        perTraveller: false,
      },
      {
        itemName: 'Accommodation confirmation',
        category: 'Hotel Confirmation',
        description: 'Suggested check: Store hotel booking voucher or host address details.',
        isRequired: true,
        perTraveller: false,
      },
      {
        itemName: 'Travel insurance policy',
        category: 'Travel Insurance',
        description: 'Suggested check: Carry medical and trip coverage policy number and emergency helpline.',
        isRequired: true,
        perTraveller: true,
      },
      {
        itemName: 'Return or onward travel booking',
        category: 'Return Ticket',
        description: 'Suggested check: Confirm proof of return or onward travel itinerary.',
        isRequired: true,
        perTraveller: false,
      },
      {
        itemName: 'Emergency contact details',
        category: 'Other Documents',
        description: 'Suggested check: Save local emergency contacts, embassy details, and family contacts.',
        isRequired: false,
        perTraveller: false,
      }
    );
  } else {
    items.push(
      {
        itemName: 'Government-issued photo ID',
        category: 'National ID',
        description: 'Suggested check: Valid national ID, driver licence, or passport for domestic check-in.',
        isRequired: true,
        perTraveller: true,
      },
      {
        itemName: 'Transport booking confirmation',
        category: 'Flight Ticket',
        description: 'Suggested check: Flight, rail, or bus ticket and confirmation reference.',
        isRequired: true,
        perTraveller: false,
      },
      {
        itemName: 'Accommodation confirmation',
        category: 'Hotel Confirmation',
        description: 'Suggested check: Hotel or stay reservation confirmation.',
        isRequired: true,
        perTraveller: false,
      },
      {
        itemName: 'Emergency contact details',
        category: 'Other Documents',
        description: 'Suggested check: Emergency contact phone numbers and health insurance card.',
        isRequired: false,
        perTraveller: false,
      }
    );
  }

  if (purpose === 'Business') {
    items.push({
      itemName: 'Business invitation or meeting details',
      category: 'Other Documents',
      description: 'Suggested check: Conference registration, host letter, or client meeting agenda (if applicable).',
      isRequired: true,
      perTraveller: false,
    });
  } else if (purpose === 'Education') {
    items.push({
      itemName: 'University / institution admission letter',
      category: 'Other Documents',
      description: 'Suggested check: Enrolment confirmation or student documentation (if applicable).',
      isRequired: true,
      perTraveller: true,
    });
  } else if (purpose === 'Family') {
    items.push({
      itemName: 'Family host contact & address',
      category: 'Other Documents',
      description: 'Suggested check: Address and phone details of family members you are visiting.',
      isRequired: false,
      perTraveller: false,
    });
  }

  return items;
}

/**
 * Masks sensitive numbers like passport numbers so only the last 4 characters are shown in UI.
 */
export function maskSensitiveNumber(value?: string | null): string {
  if (!value) return '';
  const cleaned = value.trim();
  if (cleaned.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

/**
 * Verifies real binary magic bytes for PDF, JPEG, and PNG files (never trusting extension alone).
 */
export function validateFileSignature(
  buffer: Buffer,
  declaredMimeType: string
): { valid: boolean; detectedMime?: string; reason?: string } {
  if (!buffer || buffer.length < 8) {
    return { valid: false, reason: 'File is empty or corrupted.' };
  }

  // PDF: %PDF- (25 50 44 46 2D)
  const isPdf =
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d;

  // JPEG: FF D8 FF
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  if (isPdf && declaredMimeType === 'application/pdf') {
    return { valid: true, detectedMime: 'application/pdf' };
  }
  if (isJpeg && (declaredMimeType === 'image/jpeg' || declaredMimeType === 'image/jpg')) {
    return { valid: true, detectedMime: 'image/jpeg' };
  }
  if (isPng && declaredMimeType === 'image/png') {
    return { valid: true, detectedMime: 'image/png' };
  }

  return {
    valid: false,
    reason: 'File content does not match an allowed PDF, JPG, or PNG format.',
  };
}

/**
 * Escapes user input safely before constructing MongoDB regex filters.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
