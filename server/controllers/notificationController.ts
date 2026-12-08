import type { Response, NextFunction } from 'express';
import { Notification } from '../models/Notification.ts';
import { Trip } from '../models/Trip.ts';
import { Traveller } from '../models/Traveller.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { ApiError } from '../middleware/errorHandler.ts';
import { syncNotificationsForUser } from '../services/tripService.ts';

export async function listNotifications(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    await syncNotificationsForUser(userId);

    const [notifications, trips, travellers] = await Promise.all([
      Notification.find({ userId }).sort({ isRead: 1, createdAt: -1 }).limit(50).lean(),
      Trip.find({ userId }).select('_id tripName').lean(),
      Traveller.find({ userId }).select('_id fullName').lean(),
    ]);

    const tripMap = new Map(trips.map((t) => [String(t._id), t.tripName]));
    const travellerMap = new Map(travellers.map((t) => [String(t._id), t.fullName]));

    const formatted = notifications.map((n) => ({
      _id: String(n._id),
      tripId: n.tripId ? String(n.tripId) : null,
      tripName: n.tripId ? tripMap.get(String(n.tripId)) : undefined,
      travellerId: n.travellerId ? String(n.travellerId) : null,
      travellerName: n.travellerId ? travellerMap.get(String(n.travellerId)) : undefined,
      title: n.title,
      message: n.message,
      notificationType: n.notificationType,
      isRead: Boolean(n.isRead),
      createdAt: n.createdAt,
    }));

    const unreadCount = formatted.filter((n) => !n.isRead).length;

    res.json({
      success: true,
      data: {
        notifications: formatted,
        unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const notif = await Notification.findOneAndUpdate(
      { _id: id, userId },
      { $set: { isRead: true } },
      { new: true }
    ).lean();

    if (!notif) {
      throw new ApiError(404, 'Notification not found or you do not have access to it.');
    }

    res.json({
      success: true,
      message: 'Notification marked as read.',
      data: { notification: { ...notif, _id: String(notif._id) } },
    });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true } });

    res.json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (err) {
    next(err);
  }
}
