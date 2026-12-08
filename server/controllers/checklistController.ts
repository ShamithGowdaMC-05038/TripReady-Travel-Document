import type { Response, NextFunction } from 'express';
import { Trip } from '../models/Trip.ts';
import { Traveller } from '../models/Traveller.ts';
import { ChecklistItem } from '../models/ChecklistItem.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { ApiError } from '../middleware/errorHandler.ts';
import { getTripReadinessSummary, logActivity } from '../services/tripService.ts';

export async function listChecklist(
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

    const [items, travellers] = await Promise.all([
      ChecklistItem.find({ tripId, userId }).sort({ isRequired: -1, createdAt: 1 }).lean(),
      Traveller.find({ tripId, userId }).select('_id fullName').lean(),
    ]);

    const travellerNames = new Map(travellers.map((t) => [String(t._id), t.fullName]));
    const summary = await getTripReadinessSummary(trip);

    res.json({
      success: true,
      data: {
        items: items.map((c) => ({
          ...c,
          _id: String(c._id),
          tripId: String(c.tripId),
          travellerId: c.travellerId ? String(c.travellerId) : null,
          travellerName: c.travellerId ? travellerNames.get(String(c.travellerId)) : undefined,
        })),
        readiness: summary.readiness,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createChecklistItem(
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

    const { itemName, category, description, travellerId, isRequired, dueDate } = req.body;

    let validatedTravellerId: string | null = null;
    if (travellerId) {
      const traveller = await Traveller.findOne({ _id: travellerId, tripId, userId }).lean();
      if (!traveller) {
        throw new ApiError(400, 'Selected traveller does not belong to this trip.');
      }
      validatedTravellerId = String(traveller._id);
    }

    const item = await ChecklistItem.create({
      userId,
      tripId,
      travellerId: validatedTravellerId,
      itemName: String(itemName).trim(),
      category: category || 'Other Documents',
      description: description ? String(description).trim() : '',
      isRequired: isRequired !== undefined ? Boolean(isRequired) : true,
      isCompleted: false,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      isCustom: true,
      isSuggested: false,
    });

    await logActivity({
      userId,
      tripId,
      action: 'Checklist Item Added',
      description: `Added custom checklist item "${item.itemName}".`,
    });

    const summary = await getTripReadinessSummary(trip);

    res.status(201).json({
      success: true,
      message: 'Checklist item added.',
      data: {
        item: {
          ...item.toObject(),
          _id: String(item._id),
          tripId: String(item.tripId),
          travellerId: item.travellerId ? String(item.travellerId) : null,
        },
        readiness: summary.readiness,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateChecklistItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const item = await ChecklistItem.findOne({ _id: id, userId });
    if (!item) {
      throw new ApiError(404, 'Checklist item not found or you do not have access to it.');
    }

    const prevCompleted = item.isCompleted;
    const { itemName, category, description, travellerId, isRequired, isCompleted, dueDate } =
      req.body;

    if (itemName !== undefined) item.itemName = String(itemName).trim();
    if (category !== undefined) item.category = String(category).trim();
    if (description !== undefined) item.description = String(description).trim();
    if (isRequired !== undefined) item.isRequired = Boolean(isRequired);
    if (isCompleted !== undefined) item.isCompleted = Boolean(isCompleted);
    if (dueDate !== undefined) item.dueDate = dueDate ? new Date(dueDate) : undefined;
    if (travellerId !== undefined) {
      if (!travellerId) {
        item.travellerId = null;
      } else {
        const traveller = await Traveller.findOne({
          _id: travellerId,
          tripId: item.tripId,
          userId,
        }).lean();
        if (!traveller) {
          throw new ApiError(400, 'Selected traveller does not belong to this trip.');
        }
        item.travellerId = traveller._id;
      }
    }

    await item.save();

    const trip = await Trip.findOne({ _id: item.tripId, userId }).lean();
    if (prevCompleted !== item.isCompleted) {
      await logActivity({
        userId,
        tripId: String(item.tripId),
        action: item.isCompleted ? 'Checklist Item Completed' : 'Checklist Item Reopened',
        description: `${item.isCompleted ? 'Completed' : 'Marked pending'}: "${item.itemName}".`,
      });
    }

    const summary = trip ? await getTripReadinessSummary(trip) : null;

    res.json({
      success: true,
      message: 'Checklist item updated.',
      data: {
        item: {
          ...item.toObject(),
          _id: String(item._id),
          tripId: String(item.tripId),
          travellerId: item.travellerId ? String(item.travellerId) : null,
        },
        readiness: summary?.readiness,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteChecklistItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const item = await ChecklistItem.findOne({ _id: id, userId }).lean();
    if (!item) {
      throw new ApiError(404, 'Checklist item not found or you do not have access to it.');
    }

    await ChecklistItem.deleteOne({ _id: id, userId });
    await logActivity({
      userId,
      tripId: String(item.tripId),
      action: 'Checklist Item Deleted',
      description: `Removed checklist item "${item.itemName}".`,
    });

    const trip = await Trip.findOne({ _id: item.tripId, userId }).lean();
    const summary = trip ? await getTripReadinessSummary(trip) : null;

    res.json({
      success: true,
      message: 'Checklist item removed.',
      data: { readiness: summary?.readiness },
    });
  } catch (err) {
    next(err);
  }
}
