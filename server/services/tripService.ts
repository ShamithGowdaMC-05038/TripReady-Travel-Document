import fs from 'fs';
import os from 'os';
import path from 'path';
import { Trip, type ITrip } from '../models/Trip.ts';
import { Traveller } from '../models/Traveller.ts';
import { TravelDocument } from '../models/Document.ts';
import { ChecklistItem } from '../models/ChecklistItem.ts';
import { Booking } from '../models/Booking.ts';
import { Notification } from '../models/Notification.ts';
import { ActivityLog } from '../models/ActivityLog.ts';
import {
  calculateTripReadiness,
  evaluateDocumentExpiry,
  generateSmartChecklistTemplates,
  maskSensitiveNumber,
  type ExpiryEvaluation,
  type ReadinessSummary,
} from '../utils/readiness.ts';

function resolveWritableUploadsDir(): string {
  const preferred = path.resolve(process.cwd(), 'server', 'uploads');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'tripready-uploads');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

export const UPLOADS_DIR = resolveWritableUploadsDir();

export interface EnrichedDocument {
  _id: string;
  tripId: string;
  tripName?: string;
  travellerId: string | null;
  travellerName?: string;
  documentName: string;
  documentType: string;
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
  status: ExpiryEvaluation['status'];
  alertTier: ExpiryEvaluation['alertTier'];
  daysUntilExpiry: number | null;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Safely deletes a stored file inside UPLOADS_DIR with strict path traversal confinement.
 */
export function safelyRemoveUploadedFile(storedFileName?: string | null): void {
  if (!storedFileName) return;
  const resolved = path.resolve(UPLOADS_DIR, path.basename(storedFileName));
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return;
  }
  if (fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export function resolveSafeUploadPath(storedFileName: string): string | null {
  if (!storedFileName) return null;
  const baseName = path.basename(storedFileName);
  const resolved = path.resolve(UPLOADS_DIR, baseName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

/**
 * Dynamically calculates expiry status and masks sensitive numbers on a document record.
 */
export function enrichDocumentRecord(
  doc: Record<string, any>,
  maps?: {
    tripNames?: Map<string, string>;
    travellerNames?: Map<string, string>;
  }
): EnrichedDocument {
  const evalResult = evaluateDocumentExpiry(doc.expiryDate, {
    isMissing: Boolean(doc.isMissing),
    verificationStatus: doc.verificationStatus,
  });

  const tripIdStr = doc.tripId?._id ? String(doc.tripId._id) : String(doc.tripId);
  const travellerIdStr = doc.travellerId
    ? doc.travellerId._id
      ? String(doc.travellerId._id)
      : String(doc.travellerId)
    : null;

  const tripName =
    doc.tripId?.tripName || (maps?.tripNames ? maps.tripNames.get(tripIdStr) : undefined);
  const travellerName =
    doc.travellerId?.fullName ||
    (travellerIdStr && maps?.travellerNames
      ? maps.travellerNames.get(travellerIdStr)
      : undefined);

  return {
    _id: String(doc._id),
    tripId: tripIdStr,
    tripName,
    travellerId: travellerIdStr,
    travellerName,
    documentName: doc.documentName,
    documentType: doc.documentType,
    documentNumberMasked: maskSensitiveNumber(doc.documentNumber),
    hasDocumentNumber: Boolean(doc.documentNumber),
    issueDate: doc.issueDate ? new Date(doc.issueDate).toISOString() : null,
    expiryDate: doc.expiryDate ? new Date(doc.expiryDate).toISOString() : null,
    hasFile: Boolean(doc.filePath),
    originalFileName: doc.originalFileName || '',
    mimeType: doc.mimeType || '',
    fileSize: doc.fileSize || 0,
    isMissing: Boolean(doc.isMissing),
    verificationStatus: doc.verificationStatus || 'Verified',
    status: evalResult.status,
    alertTier: evalResult.alertTier,
    daysUntilExpiry: evalResult.daysUntilExpiry,
    notes: doc.notes || '',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  };
}

export async function logActivity(params: {
  userId: string;
  tripId?: string | null;
  action: string;
  description: string;
}): Promise<void> {
  try {
    await ActivityLog.create({
      userId: params.userId,
      tripId: params.tripId || null,
      action: params.action,
      description: params.description,
    });
  } catch (err) {
    console.error('[ActivityLog Error]', err);
  }
}

/**
 * Seeds shared (trip-level) smart checklist items when a trip is created.
 */
export async function seedTripChecklist(trip: ITrip): Promise<void> {
  const templates = generateSmartChecklistTemplates(trip.travelType, trip.purpose).filter(
    (t) => !t.perTraveller
  );
  if (templates.length === 0) return;

  const dueDate = new Date(trip.departureDate);
  dueDate.setDate(dueDate.getDate() - 7);

  await ChecklistItem.insertMany(
    templates.map((t) => ({
      userId: trip.userId,
      tripId: trip._id,
      travellerId: null,
      itemName: t.itemName,
      category: t.category,
      description: t.description,
      isRequired: t.isRequired,
      isCompleted: false,
      dueDate,
      isCustom: false,
      isSuggested: true,
    }))
  );
}

/**
 * Seeds individual per-traveller smart checklist items when a traveller is added to a trip.
 */
export async function seedTravellerChecklist(
  trip: ITrip,
  travellerId: string,
  travellerName: string
): Promise<void> {
  const templates = generateSmartChecklistTemplates(trip.travelType, trip.purpose).filter(
    (t) => t.perTraveller
  );
  if (templates.length === 0) return;

  const dueDate = new Date(trip.departureDate);
  dueDate.setDate(dueDate.getDate() - 14);

  await ChecklistItem.insertMany(
    templates.map((t) => ({
      userId: trip.userId,
      tripId: trip._id,
      travellerId,
      itemName: `${t.itemName} (${travellerName})`,
      category: t.category,
      description: t.description,
      isRequired: t.isRequired,
      isCompleted: false,
      dueDate,
      isCustom: false,
      isSuggested: true,
    }))
  );
}

/**
 * Computes readiness summary and counts for a single trip from MongoDB records.
 */
export async function getTripReadinessSummary(trip: Record<string, any>): Promise<{
  readiness: ReadinessSummary;
  travellerCount: number;
  documentCount: number;
  bookingCount: number;
}> {
  const tripId = trip._id;
  const [checklistItems, documents, bookings, travellerCount] = await Promise.all([
    ChecklistItem.find({ tripId }).select('isRequired isCompleted').lean(),
    TravelDocument.find({ tripId }).select('expiryDate isMissing verificationStatus').lean(),
    Booking.find({ tripId }).select('bookingType status').lean(),
    Traveller.countDocuments({ tripId }),
  ]);

  const enrichedDocs = documents.map((d) =>
    evaluateDocumentExpiry(d.expiryDate, {
      isMissing: Boolean(d.isMissing),
      verificationStatus: d.verificationStatus,
    })
  );

  const readiness = calculateTripReadiness({
    checklistItems: checklistItems.map((c) => ({
      isRequired: Boolean(c.isRequired),
      isCompleted: Boolean(c.isCompleted),
    })),
    documents: enrichedDocs,
    bookings: bookings.map((b) => ({
      bookingType: b.bookingType,
      status: b.status,
    })),
    travelType: trip.travelType || 'International',
    tripStatus: trip.status,
  });

  return {
    readiness,
    travellerCount,
    documentCount: documents.length,
    bookingCount: bookings.length,
  };
}

/**
 * Synchronizes dynamic expiry and missing-document notifications in MongoDB for a user
 * without duplicating existing alerts.
 */
export async function syncNotificationsForUser(userId: string): Promise<void> {
  const [trips, documents, travellers] = await Promise.all([
    Trip.find({ userId, status: { $nin: ['Completed', 'Cancelled'] } })
      .select('_id tripName')
      .lean(),
    TravelDocument.find({ userId }).lean(),
    Traveller.find({ userId }).select('_id fullName').lean(),
  ]);

  const activeTripMap = new Map(trips.map((t) => [String(t._id), t.tripName]));
  const travellerMap = new Map(travellers.map((t) => [String(t._id), t.fullName]));

  const desiredAlerts: Array<{
    alertKey: string;
    tripId: string;
    travellerId: string | null;
    documentId: string;
    title: string;
    message: string;
    notificationType: 'expired' | 'expiring_7' | 'expiring_30' | 'expiring_60' | 'missing_document';
  }> = [];

  for (const doc of documents) {
    const tripIdStr = String(doc.tripId);
    const tripName = activeTripMap.get(tripIdStr);
    if (!tripName) continue;

    const travellerIdStr = doc.travellerId ? String(doc.travellerId) : null;
    const travellerName = travellerIdStr ? travellerMap.get(travellerIdStr) : undefined;
    const ownerLabel = travellerName ? ` for ${travellerName}` : '';

    const evalRes = evaluateDocumentExpiry(doc.expiryDate, {
      isMissing: Boolean(doc.isMissing),
      verificationStatus: doc.verificationStatus,
    });

    if (evalRes.alertTier === 'expired') {
      desiredAlerts.push({
        alertKey: `doc:${doc._id}:expired`,
        tripId: tripIdStr,
        travellerId: travellerIdStr,
        documentId: String(doc._id),
        title: `Expired Document: ${doc.documentName}`,
        message: `${doc.documentType}${ownerLabel} on "${tripName}" expired ${Math.abs(evalRes.daysUntilExpiry ?? 0)} day(s) ago.`,
        notificationType: 'expired',
      });
    } else if (evalRes.alertTier === 'within_7_days') {
      desiredAlerts.push({
        alertKey: `doc:${doc._id}:expiring_7`,
        tripId: tripIdStr,
        travellerId: travellerIdStr,
        documentId: String(doc._id),
        title: `Urgent Expiry (<= 7 days): ${doc.documentName}`,
        message: `${doc.documentType}${ownerLabel} on "${tripName}" expires in ${evalRes.daysUntilExpiry} day(s).`,
        notificationType: 'expiring_7',
      });
    } else if (evalRes.alertTier === 'within_30_days') {
      desiredAlerts.push({
        alertKey: `doc:${doc._id}:expiring_30`,
        tripId: tripIdStr,
        travellerId: travellerIdStr,
        documentId: String(doc._id),
        title: `Expiring Within 30 Days: ${doc.documentName}`,
        message: `${doc.documentType}${ownerLabel} on "${tripName}" expires in ${evalRes.daysUntilExpiry} day(s).`,
        notificationType: 'expiring_30',
      });
    } else if (evalRes.alertTier === 'within_60_days') {
      desiredAlerts.push({
        alertKey: `doc:${doc._id}:expiring_60`,
        tripId: tripIdStr,
        travellerId: travellerIdStr,
        documentId: String(doc._id),
        title: `Expiring Within 60 Days: ${doc.documentName}`,
        message: `${doc.documentType}${ownerLabel} on "${tripName}" expires in ${evalRes.daysUntilExpiry} day(s).`,
        notificationType: 'expiring_60',
      });
    } else if (evalRes.alertTier === 'missing') {
      desiredAlerts.push({
        alertKey: `doc:${doc._id}:missing`,
        tripId: tripIdStr,
        travellerId: travellerIdStr,
        documentId: String(doc._id),
        title: `Missing Document: ${doc.documentName}`,
        message: `${doc.documentType}${ownerLabel} is marked missing for "${tripName}".`,
        notificationType: 'missing_document',
      });
    }
  }

  if (desiredAlerts.length === 0) return;

  const existingKeys = new Set(
    (
      await Notification.find({
        userId,
        alertKey: { $in: desiredAlerts.map((a) => a.alertKey) },
      })
        .select('alertKey')
        .lean()
    ).map((n) => n.alertKey)
  );

  const toInsert = desiredAlerts
    .filter((a) => !existingKeys.has(a.alertKey))
    .map((a) => ({
      userId,
      tripId: a.tripId,
      travellerId: a.travellerId,
      documentId: a.documentId,
      alertKey: a.alertKey,
      title: a.title,
      message: a.message,
      notificationType: a.notificationType,
      isRead: false,
    }));

  if (toInsert.length > 0) {
    await Notification.insertMany(toInsert);
  }
}

/**
 * Safely deletes a trip and all associated child records & uploaded files.
 */
export async function cascadeDeleteTrip(userId: string, tripId: string): Promise<void> {
  const docs = await TravelDocument.find({ userId, tripId }).select('filePath').lean();
  for (const doc of docs) {
    safelyRemoveUploadedFile(doc.filePath);
  }

  await Promise.all([
    Traveller.deleteMany({ userId, tripId }),
    TravelDocument.deleteMany({ userId, tripId }),
    ChecklistItem.deleteMany({ userId, tripId }),
    Booking.deleteMany({ userId, tripId }),
    Notification.deleteMany({ userId, tripId }),
    ActivityLog.deleteMany({ userId, tripId }),
    Trip.deleteOne({ _id: tripId, userId }),
  ]);
}
