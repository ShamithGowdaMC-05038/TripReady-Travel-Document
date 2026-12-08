import type { Response, NextFunction } from 'express';
import { Trip } from '../models/Trip.ts';
import { Traveller } from '../models/Traveller.ts';
import { TravelDocument } from '../models/Document.ts';
import { ChecklistItem } from '../models/ChecklistItem.ts';
import { Booking } from '../models/Booking.ts';
import { ActivityLog } from '../models/ActivityLog.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { ApiError } from '../middleware/errorHandler.ts';
import { escapeRegex, maskSensitiveNumber } from '../utils/readiness.ts';
import {
  cascadeDeleteTrip,
  enrichDocumentRecord,
  getTripReadinessSummary,
  logActivity,
  seedTripChecklist,
  syncNotificationsForUser,
} from '../services/tripService.ts';

export async function listTrips(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { search, status, timeframe, page = '1', limit = '20' } = req.query;

    const filter: Record<string, any> = { userId };

    if (typeof status === 'string' && status && status !== 'All') {
      filter.status = status;
    }

    const now = new Date();
    if (timeframe === 'upcoming') {
      filter.departureDate = { $gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) };
      filter.status = { $nin: ['Completed', 'Cancelled'] };
    } else if (timeframe === 'completed') {
      filter.status = 'Completed';
    }

    if (typeof search === 'string' && search.trim()) {
      const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
      // Also match trips containing matching travellers or documents
      const [matchingTravellers, matchingDocs] = await Promise.all([
        Traveller.find({ userId, fullName: safeRegex }).select('tripId').lean(),
        TravelDocument.find({ userId, documentName: safeRegex }).select('tripId').lean(),
      ]);
      const extraTripIds = [
        ...matchingTravellers.map((t) => t.tripId),
        ...matchingDocs.map((d) => d.tripId),
      ];

      filter.$or = [
        { tripName: safeRegex },
        { destinationCountry: safeRegex },
        { destinationCity: safeRegex },
        ...(extraTripIds.length > 0 ? [{ _id: { $in: extraTripIds } }] : []),
      ];
    }

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(String(limit), 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [trips, total] = await Promise.all([
      Trip.find(filter).sort({ departureDate: 1 }).skip(skip).limit(limitNum).lean(),
      Trip.countDocuments(filter),
    ]);

    const enriched = await Promise.all(
      trips.map(async (trip) => {
        const stats = await getTripReadinessSummary(trip);
        return {
          ...trip,
          _id: String(trip._id),
          travellerCount: stats.travellerCount,
          documentCount: stats.documentCount,
          bookingCount: stats.bookingCount,
          readiness: stats.readiness,
        };
      })
    );

    res.json({
      success: true,
      data: {
        trips: enriched,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.max(1, Math.ceil(total / limitNum)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createTrip(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const {
      tripName,
      destinationCountry,
      destinationCity,
      departureDate,
      returnDate,
      purpose,
      travelType,
      status,
      notes,
    } = req.body;

    const dep = new Date(departureDate);
    const ret = new Date(returnDate);
    if (ret < dep) {
      throw new ApiError(400, 'Return date cannot be earlier than the departure date.');
    }

    const trip = await Trip.create({
      userId,
      tripName: String(tripName).trim(),
      destinationCountry: String(destinationCountry).trim(),
      destinationCity: String(destinationCity).trim(),
      departureDate: dep,
      returnDate: ret,
      purpose: purpose || 'Tourism',
      travelType: travelType || 'International',
      status: status || 'Planning',
      notes: notes ? String(notes).trim() : '',
    });

    await seedTripChecklist(trip);
    await logActivity({
      userId,
      tripId: String(trip._id),
      action: 'Trip Created',
      description: `Created trip "${trip.tripName}" to ${trip.destinationCity}, ${trip.destinationCountry}.`,
    });

    const stats = await getTripReadinessSummary(trip.toObject());

    res.status(201).json({
      success: true,
      message: 'Trip created and suggested checklist generated.',
      data: {
        trip: {
          ...trip.toObject(),
          _id: String(trip._id),
          travellerCount: stats.travellerCount,
          documentCount: stats.documentCount,
          bookingCount: stats.bookingCount,
          readiness: stats.readiness,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getTripById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const tripId = req.params.id;

    const trip = await Trip.findOne({ _id: tripId, userId }).lean();
    if (!trip) {
      throw new ApiError(404, 'Trip not found or you do not have access to it.');
    }

    const [travellers, documents, checklistItems, bookings, activities] = await Promise.all([
      Traveller.find({ tripId, userId }).sort({ createdAt: 1 }).lean(),
      TravelDocument.find({ tripId, userId }).sort({ createdAt: -1 }).lean(),
      ChecklistItem.find({ tripId, userId }).sort({ isRequired: -1, createdAt: 1 }).lean(),
      Booking.find({ tripId, userId }).sort({ travelDate: 1, createdAt: -1 }).lean(),
      ActivityLog.find({ tripId, userId }).sort({ createdAt: -1 }).limit(30).lean(),
    ]);

    const travellerNames = new Map(travellers.map((t) => [String(t._id), t.fullName]));
    const tripNames = new Map([[String(trip._id), trip.tripName]]);

    const enrichedDocs = documents.map((d) =>
      enrichDocumentRecord(d, { tripNames, travellerNames })
    );

    const enrichedTravellers = travellers.map((t) => {
      const tId = String(t._id);
      const tChecklist = checklistItems.filter(
        (c) => c.travellerId && String(c.travellerId) === tId
      );
      const tReq = tChecklist.filter((c) => c.isRequired);
      const tComp = tReq.filter((c) => c.isCompleted).length;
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
        readinessScore: tReq.length === 0 ? 0 : Math.round((tComp / tReq.length) * 100),
        completedRequired: tComp,
        totalRequired: tReq.length,
        documentSummary: {
          total: tDocs.length,
          valid: tDocs.filter((d) => d.status === 'Valid').length,
          expiringSoon: tDocs.filter((d) => d.status === 'Expiring Soon').length,
          expired: tDocs.filter((d) => d.status === 'Expired').length,
          missing: tDocs.filter((d) => d.status === 'Missing').length,
        },
      };
    });

    const summary = await getTripReadinessSummary(trip);
    const msPerDay = 24 * 60 * 60 * 1000;
    const daysUntilDeparture = Math.ceil(
      (new Date(trip.departureDate).getTime() - Date.now()) / msPerDay
    );

    res.json({
      success: true,
      data: {
        trip: {
          ...trip,
          _id: String(trip._id),
          daysUntilDeparture,
          travellerCount: travellers.length,
          readiness: summary.readiness,
        },
        travellers: enrichedTravellers,
        documents: enrichedDocs,
        checklist: checklistItems.map((c) => ({
          ...c,
          _id: String(c._id),
          tripId: String(c.tripId),
          travellerId: c.travellerId ? String(c.travellerId) : null,
          travellerName: c.travellerId ? travellerNames.get(String(c.travellerId)) : undefined,
        })),
        bookings: bookings.map((b) => ({
          ...b,
          _id: String(b._id),
          tripId: String(b.tripId),
          documentId: b.documentId ? String(b.documentId) : null,
        })),
        activities: activities.map((a) => ({
          ...a,
          _id: String(a._id),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTrip(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const tripId = req.params.id;

    const existing = await Trip.findOne({ _id: tripId, userId });
    if (!existing) {
      throw new ApiError(404, 'Trip not found or you do not have access to it.');
    }

    const dep = req.body.departureDate ? new Date(req.body.departureDate) : existing.departureDate;
    const ret = req.body.returnDate ? new Date(req.body.returnDate) : existing.returnDate;
    if (ret < dep) {
      throw new ApiError(400, 'Return date cannot be earlier than the departure date.');
    }

    const updatableFields = [
      'tripName',
      'destinationCountry',
      'destinationCity',
      'purpose',
      'travelType',
      'status',
      'notes',
    ] as const;

    for (const field of updatableFields) {
      if (req.body[field] !== undefined) {
        (existing as any)[field] =
          typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    }
    existing.departureDate = dep;
    existing.returnDate = ret;

    await existing.save();
    await logActivity({
      userId,
      tripId,
      action: 'Trip Updated',
      description: `Updated details for "${existing.tripName}".`,
    });
    await syncNotificationsForUser(userId);

    const stats = await getTripReadinessSummary(existing.toObject());

    res.json({
      success: true,
      message: 'Trip updated successfully.',
      data: {
        trip: {
          ...existing.toObject(),
          _id: String(existing._id),
          travellerCount: stats.travellerCount,
          readiness: stats.readiness,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTrip(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const tripId = req.params.id;

    const trip = await Trip.findOne({ _id: tripId, userId }).lean();
    if (!trip) {
      throw new ApiError(404, 'Trip not found or you do not have access to it.');
    }

    await cascadeDeleteTrip(userId, tripId);
    await logActivity({
      userId,
      tripId: null,
      action: 'Trip Deleted',
      description: `Deleted trip "${trip.tripName}" and associated records.`,
    });

    res.json({
      success: true,
      message: 'Trip and all associated records deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}
