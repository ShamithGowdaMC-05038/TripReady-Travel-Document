import type { Response, NextFunction } from 'express';
import { Trip } from '../models/Trip.ts';
import { Traveller } from '../models/Traveller.ts';
import { TravelDocument } from '../models/Document.ts';
import { ChecklistItem } from '../models/ChecklistItem.ts';
import { Notification } from '../models/Notification.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { ApiError } from '../middleware/errorHandler.ts';
import { maskSensitiveNumber } from '../utils/readiness.ts';
import {
  enrichDocumentRecord,
  logActivity,
  safelyRemoveUploadedFile,
  seedTravellerChecklist,
  syncNotificationsForUser,
} from '../services/tripService.ts';

export async function listTripTravellers(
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

    const [travellers, checklistItems, documents] = await Promise.all([
      Traveller.find({ tripId, userId }).sort({ createdAt: 1 }).lean(),
      ChecklistItem.find({ tripId, userId }).lean(),
      TravelDocument.find({ tripId, userId }).lean(),
    ]);

    const enrichedDocs = documents.map((d) => enrichDocumentRecord(d));

    const formatted = travellers.map((t) => {
      const tId = String(t._id);
      const tChecklist = checklistItems.filter(
        (c) => c.travellerId && String(c.travellerId) === tId
      );
      const reqItems = tChecklist.filter((c) => c.isRequired);
      const completed = reqItems.filter((c) => c.isCompleted).length;
      const tDocs = enrichedDocs.filter((d) => d.travellerId === tId);

      return {
        _id: tId,
        tripId: String(t.tripId),
        fullName: t.fullName,
        dateOfBirth: t.dateOfBirth ? new Date(t.dateOfBirth).toISOString() : null,
        nationality: t.nationality,
        passportNumberMasked: maskSensitiveNumber(t.passportNumber),
        hasPassportNumber: Boolean(t.passportNumber),
        passportExpiryDate: t.passportExpiryDate
          ? new Date(t.passportExpiryDate).toISOString()
          : null,
        relationship: t.relationship,
        contactInfo: t.contactInfo || '',
        readinessScore:
          reqItems.length === 0 ? 0 : Math.round((completed / reqItems.length) * 100),
        completedRequired: completed,
        totalRequired: reqItems.length,
        documentSummary: {
          total: tDocs.length,
          valid: tDocs.filter((d) => d.status === 'Valid').length,
          expiringSoon: tDocs.filter((d) => d.status === 'Expiring Soon').length,
          expired: tDocs.filter((d) => d.status === 'Expired').length,
          missing: tDocs.filter((d) => d.status === 'Missing').length,
        },
      };
    });

    res.json({
      success: true,
      data: { travellers: formatted },
    });
  } catch (err) {
    next(err);
  }
}

export async function createTraveller(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { tripId } = req.params;

    const trip = await Trip.findOne({ _id: tripId, userId });
    if (!trip) {
      throw new ApiError(404, 'Trip not found or you do not have access to it.');
    }

    const {
      fullName,
      dateOfBirth,
      nationality,
      passportNumber,
      passportExpiryDate,
      relationship,
      contactInfo,
    } = req.body;

    const traveller = await Traveller.create({
      userId,
      tripId,
      fullName: String(fullName).trim(),
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      nationality: String(nationality).trim(),
      passportNumber: passportNumber ? String(passportNumber).trim() : '',
      passportExpiryDate: passportExpiryDate ? new Date(passportExpiryDate) : undefined,
      relationship: relationship ? String(relationship).trim() : 'Companion',
      contactInfo: contactInfo ? String(contactInfo).trim() : '',
    });

    // Generate individual checklist items for this traveller
    await seedTravellerChecklist(trip, String(traveller._id), traveller.fullName);

    // If passport expiry date was entered on an International trip, also create a tracked Passport document entry automatically
    if (passportExpiryDate && trip.travelType === 'International') {
      await TravelDocument.create({
        userId,
        tripId,
        travellerId: traveller._id,
        documentName: `${traveller.fullName} – Passport`,
        documentType: 'Passport',
        documentNumber: traveller.passportNumber || '',
        expiryDate: new Date(passportExpiryDate),
        verificationStatus: 'Verified',
        isMissing: false,
        notes: 'Created from traveller profile.',
      });
    }

    await logActivity({
      userId,
      tripId,
      action: 'Traveller Added',
      description: `Added traveller ${traveller.fullName} (${traveller.relationship}) to "${trip.tripName}".`,
    });
    await syncNotificationsForUser(userId);

    res.status(201).json({
      success: true,
      message: 'Traveller added and individual checklist generated.',
      data: {
        traveller: {
          _id: String(traveller._id),
          tripId: String(traveller.tripId),
          fullName: traveller.fullName,
          dateOfBirth: traveller.dateOfBirth ? traveller.dateOfBirth.toISOString() : null,
          nationality: traveller.nationality,
          passportNumberMasked: maskSensitiveNumber(traveller.passportNumber),
          hasPassportNumber: Boolean(traveller.passportNumber),
          passportExpiryDate: traveller.passportExpiryDate
            ? traveller.passportExpiryDate.toISOString()
            : null,
          relationship: traveller.relationship,
          contactInfo: traveller.contactInfo || '',
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTraveller(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const traveller = await Traveller.findOne({ _id: id, userId });
    if (!traveller) {
      throw new ApiError(404, 'Traveller not found or you do not have access to it.');
    }

    const {
      fullName,
      dateOfBirth,
      nationality,
      passportNumber,
      passportExpiryDate,
      relationship,
      contactInfo,
    } = req.body;

    if (fullName !== undefined) traveller.fullName = String(fullName).trim();
    if (dateOfBirth !== undefined) {
      traveller.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : undefined;
    }
    if (nationality !== undefined) traveller.nationality = String(nationality).trim();
    if (passportNumber !== undefined && String(passportNumber).trim() !== '') {
      traveller.passportNumber = String(passportNumber).trim();
    }
    if (passportExpiryDate !== undefined) {
      traveller.passportExpiryDate = passportExpiryDate
        ? new Date(passportExpiryDate)
        : undefined;
    }
    if (relationship !== undefined) traveller.relationship = String(relationship).trim();
    if (contactInfo !== undefined) traveller.contactInfo = String(contactInfo).trim();

    await traveller.save();
    await logActivity({
      userId,
      tripId: String(traveller.tripId),
      action: 'Traveller Updated',
      description: `Updated traveller profile for ${traveller.fullName}.`,
    });

    res.json({
      success: true,
      message: 'Traveller updated successfully.',
      data: {
        traveller: {
          _id: String(traveller._id),
          tripId: String(traveller.tripId),
          fullName: traveller.fullName,
          dateOfBirth: traveller.dateOfBirth ? traveller.dateOfBirth.toISOString() : null,
          nationality: traveller.nationality,
          passportNumberMasked: maskSensitiveNumber(traveller.passportNumber),
          hasPassportNumber: Boolean(traveller.passportNumber),
          passportExpiryDate: traveller.passportExpiryDate
            ? traveller.passportExpiryDate.toISOString()
            : null,
          relationship: traveller.relationship,
          contactInfo: traveller.contactInfo || '',
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTraveller(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const traveller = await Traveller.findOne({ _id: id, userId }).lean();
    if (!traveller) {
      throw new ApiError(404, 'Traveller not found or you do not have access to it.');
    }

    const docs = await TravelDocument.find({ userId, travellerId: id }).select('filePath').lean();
    for (const d of docs) {
      safelyRemoveUploadedFile(d.filePath);
    }

    await Promise.all([
      TravelDocument.deleteMany({ userId, travellerId: id }),
      ChecklistItem.deleteMany({ userId, travellerId: id }),
      Notification.deleteMany({ userId, travellerId: id }),
      Traveller.deleteOne({ _id: id, userId }),
    ]);

    await logActivity({
      userId,
      tripId: String(traveller.tripId),
      action: 'Traveller Removed',
      description: `Removed traveller ${traveller.fullName} and associated individual checklist items.`,
    });

    res.json({
      success: true,
      message: 'Traveller removed successfully.',
    });
  } catch (err) {
    next(err);
  }
}
