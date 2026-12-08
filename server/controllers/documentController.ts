import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Response, NextFunction } from 'express';
import { Trip } from '../models/Trip.ts';
import { Traveller } from '../models/Traveller.ts';
import { TravelDocument } from '../models/Document.ts';
import { Notification } from '../models/Notification.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { ApiError } from '../middleware/errorHandler.ts';
import { escapeRegex, evaluateDocumentExpiry, validateFileSignature } from '../utils/readiness.ts';
import {
  UPLOADS_DIR,
  enrichDocumentRecord,
  logActivity,
  resolveSafeUploadPath,
  safelyRemoveUploadedFile,
  syncNotificationsForUser,
} from '../services/tripService.ts';

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

export async function listTripDocuments(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { tripId } = req.params;
    const { status, travellerId, search } = req.query;

    const trip = await Trip.findOne({ _id: tripId, userId }).lean();
    if (!trip) {
      throw new ApiError(404, 'Trip not found or you do not have access to it.');
    }

    const query: Record<string, any> = { tripId, userId };
    if (typeof travellerId === 'string' && travellerId && travellerId !== 'all') {
      query.travellerId = travellerId === 'shared' ? null : travellerId;
    }
    if (typeof search === 'string' && search.trim()) {
      const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ documentName: safeRegex }, { documentType: safeRegex }, { notes: safeRegex }];
    }

    const [docs, travellers] = await Promise.all([
      TravelDocument.find(query).sort({ createdAt: -1 }).lean(),
      Traveller.find({ tripId, userId }).select('_id fullName').lean(),
    ]);

    const tripNames = new Map([[String(trip._id), trip.tripName]]);
    const travellerNames = new Map(travellers.map((t) => [String(t._id), t.fullName]));

    let enriched = docs.map((d) => enrichDocumentRecord(d, { tripNames, travellerNames }));

    if (typeof status === 'string' && status && status !== 'All') {
      enriched = enriched.filter((d) => {
        if (status === 'Expiring 60d') {
          return (
            d.alertTier === 'within_7_days' ||
            d.alertTier === 'within_30_days' ||
            d.alertTier === 'within_60_days'
          );
        }
        return d.status === status;
      });
    }

    res.json({
      success: true,
      data: { documents: enriched },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllUserDocuments(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { status, search, tripId } = req.query;

    const query: Record<string, any> = { userId };
    if (typeof tripId === 'string' && tripId && tripId !== 'all') {
      query.tripId = tripId;
    }

    const [docs, trips, travellers] = await Promise.all([
      TravelDocument.find(query).sort({ createdAt: -1 }).lean(),
      Trip.find({ userId }).select('_id tripName').lean(),
      Traveller.find({ userId }).select('_id fullName').lean(),
    ]);

    const tripNames = new Map(trips.map((t) => [String(t._id), t.tripName]));
    const travellerNames = new Map(travellers.map((t) => [String(t._id), t.fullName]));

    let enriched = docs.map((d) => enrichDocumentRecord(d, { tripNames, travellerNames }));

    if (typeof search === 'string' && search.trim()) {
      const needle = search.trim().toLowerCase();
      enriched = enriched.filter(
        (d) =>
          d.documentName.toLowerCase().includes(needle) ||
          d.documentType.toLowerCase().includes(needle) ||
          (d.tripName && d.tripName.toLowerCase().includes(needle)) ||
          (d.travellerName && d.travellerName.toLowerCase().includes(needle))
      );
    }

    if (typeof status === 'string' && status && status !== 'All') {
      enriched = enriched.filter((d) => {
        if (status === 'Expiring Soon') {
          return d.status === 'Expiring Soon' || d.alertTier === 'within_60_days';
        }
        return d.status === status;
      });
    }

    res.json({
      success: true,
      data: { documents: enriched },
    });
  } catch (err) {
    next(err);
  }
}

export async function createDocument(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { tripId } = req.params;

    const trip = await Trip.findOne({ _id: tripId, userId }).lean();
    if (!trip) {
      throw new ApiError(404, 'Trip not found or you do not have access to it.');
    }

    const {
      travellerId,
      documentName,
      documentType,
      documentNumber,
      issueDate,
      expiryDate,
      isMissing,
      verificationStatus,
      notes,
    } = req.body;

    let validatedTravellerId: string | null = null;
    if (travellerId) {
      const traveller = await Traveller.findOne({ _id: travellerId, tripId, userId }).lean();
      if (!traveller) {
        throw new ApiError(400, 'Selected traveller does not belong to this trip.');
      }
      validatedTravellerId = String(traveller._id);
    }

    const evalRes = evaluateDocumentExpiry(expiryDate || null, {
      isMissing: Boolean(isMissing),
      verificationStatus: verificationStatus || 'Verified',
    });

    const doc = await TravelDocument.create({
      userId,
      tripId,
      travellerId: validatedTravellerId,
      documentName: String(documentName).trim(),
      documentType,
      documentNumber: documentNumber ? String(documentNumber).trim() : '',
      issueDate: issueDate ? new Date(issueDate) : undefined,
      expiryDate: expiryDate ? new Date(expiryDate) : undefined,
      isMissing: Boolean(isMissing),
      verificationStatus: verificationStatus || 'Verified',
      status: evalRes.status,
      notes: notes ? String(notes).trim() : '',
    });

    await logActivity({
      userId,
      tripId,
      action: 'Document Added',
      description: `Added ${doc.documentType} "${doc.documentName}" (${evalRes.status}).`,
    });
    await syncNotificationsForUser(userId);

    const enriched = enrichDocumentRecord(doc.toObject());

    res.status(201).json({
      success: true,
      message: 'Document record added successfully.',
      data: { document: enriched },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateDocument(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const doc = await TravelDocument.findOne({ _id: id, userId });
    if (!doc) {
      throw new ApiError(404, 'Document not found or you do not have access to it.');
    }

    const {
      travellerId,
      documentName,
      documentType,
      documentNumber,
      issueDate,
      expiryDate,
      isMissing,
      verificationStatus,
      notes,
    } = req.body;

    if (travellerId !== undefined) {
      if (!travellerId) {
        doc.travellerId = null;
      } else {
        const traveller = await Traveller.findOne({
          _id: travellerId,
          tripId: doc.tripId,
          userId,
        }).lean();
        if (!traveller) {
          throw new ApiError(400, 'Selected traveller does not belong to this trip.');
        }
        doc.travellerId = traveller._id;
      }
    }

    if (documentName !== undefined) doc.documentName = String(documentName).trim();
    if (documentType !== undefined) doc.documentType = documentType;
    if (documentNumber !== undefined && String(documentNumber).trim() !== '') {
      doc.documentNumber = String(documentNumber).trim();
    }
    if (issueDate !== undefined) doc.issueDate = issueDate ? new Date(issueDate) : undefined;
    if (expiryDate !== undefined) doc.expiryDate = expiryDate ? new Date(expiryDate) : undefined;
    if (isMissing !== undefined) doc.isMissing = Boolean(isMissing);
    if (verificationStatus !== undefined) doc.verificationStatus = verificationStatus;
    if (notes !== undefined) doc.notes = String(notes).trim();

    const evalRes = evaluateDocumentExpiry(doc.expiryDate, {
      isMissing: Boolean(doc.isMissing),
      verificationStatus: doc.verificationStatus,
    });
    doc.status = evalRes.status;

    await doc.save();
    await logActivity({
      userId,
      tripId: String(doc.tripId),
      action: 'Document Updated',
      description: `Updated document "${doc.documentName}" (status: ${evalRes.status}).`,
    });
    await syncNotificationsForUser(userId);

    res.json({
      success: true,
      message: 'Document updated successfully.',
      data: { document: enrichDocumentRecord(doc.toObject()) },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const doc = await TravelDocument.findOne({ _id: id, userId }).lean();
    if (!doc) {
      throw new ApiError(404, 'Document not found or you do not have access to it.');
    }

    safelyRemoveUploadedFile(doc.filePath);
    await Promise.all([
      TravelDocument.deleteOne({ _id: id, userId }),
      Notification.deleteMany({ userId, documentId: id }),
    ]);

    await logActivity({
      userId,
      tripId: String(doc.tripId),
      action: 'Document Deleted',
      description: `Deleted document "${doc.documentName}".`,
    });

    res.json({
      success: true,
      message: 'Document deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadDocumentFile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const doc = await TravelDocument.findOne({ _id: id, userId });
    if (!doc) {
      throw new ApiError(404, 'Document not found or you do not have access to it.');
    }

    const file = req.file;
    if (!file || !file.buffer) {
      throw new ApiError(400, 'Please select a PDF, JPG, or PNG file to upload.');
    }

    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedMimes.includes(file.mimetype)) {
      throw new ApiError(
        400,
        'Unsupported file type. Only PDF, JPG, and PNG files are accepted.'
      );
    }

    // Verify true magic bytes so spoofed file extensions are blocked
    const sigCheck = validateFileSignature(file.buffer, file.mimetype);
    if (!sigCheck.valid || !sigCheck.detectedMime) {
      throw new ApiError(400, sigCheck.reason || 'Invalid or corrupted file signature.');
    }

    const ext = MIME_TO_EXT[sigCheck.detectedMime] || '.bin';
    const safeStoredName = `${crypto.randomUUID()}${ext}`;
    const targetPath = resolveSafeUploadPath(safeStoredName);
    if (!targetPath) {
      throw new ApiError(500, 'Unable to store uploaded file securely.');
    }

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(targetPath, file.buffer, { mode: 0o600 });

    // Remove previous uploaded file if replacing
    if (doc.filePath) {
      safelyRemoveUploadedFile(doc.filePath);
    }

    const safeOriginalName = path.basename(file.originalname).replace(/[^\w.\-() ]+/g, '_');

    doc.filePath = safeStoredName;
    doc.originalFileName = safeOriginalName;
    doc.mimeType = sigCheck.detectedMime;
    doc.fileSize = file.size;
    doc.isMissing = false;

    const evalRes = evaluateDocumentExpiry(doc.expiryDate, {
      isMissing: false,
      verificationStatus: doc.verificationStatus,
    });
    doc.status = evalRes.status;

    await doc.save();
    await logActivity({
      userId,
      tripId: String(doc.tripId),
      action: 'Document Uploaded',
      description: `Uploaded file "${safeOriginalName}" for "${doc.documentName}".`,
    });
    await syncNotificationsForUser(userId);

    res.json({
      success: true,
      message: 'Document file uploaded securely.',
      data: { document: enrichDocumentRecord(doc.toObject()) },
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadDocumentFile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const doc = await TravelDocument.findOne({ _id: id, userId }).lean();
    if (!doc) {
      throw new ApiError(404, 'Document not found or you do not have access to it.');
    }

    if (!doc.filePath) {
      throw new ApiError(404, 'No file has been uploaded for this document yet.');
    }

    const safePath = resolveSafeUploadPath(doc.filePath);
    if (!safePath || !fs.existsSync(safePath)) {
      throw new ApiError(404, 'Uploaded file could not be located on server storage.');
    }

    const downloadName = (doc.originalFileName || `${doc.documentName}.pdf`).replace(
      /["\r\n]/g,
      ''
    );

    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    fs.createReadStream(safePath).pipe(res);
  } catch (err) {
    next(err);
  }
}
