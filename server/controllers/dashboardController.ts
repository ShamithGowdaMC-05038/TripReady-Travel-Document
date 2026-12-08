import type { Response, NextFunction } from 'express';
import { Trip } from '../models/Trip.ts';
import { Traveller } from '../models/Traveller.ts';
import { TravelDocument } from '../models/Document.ts';
import { ChecklistItem } from '../models/ChecklistItem.ts';
import { ActivityLog } from '../models/ActivityLog.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  enrichDocumentRecord,
  getTripReadinessSummary,
  syncNotificationsForUser,
} from '../services/tripService.ts';

export async function getDashboardStats(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    await syncNotificationsForUser(userId);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [trips, documents, pendingChecklistCount, activities] = await Promise.all([
      Trip.find({ userId }).lean(),
      TravelDocument.find({ userId }).lean(),
      ChecklistItem.countDocuments({ userId, isRequired: true, isCompleted: false }),
      ActivityLog.find({ userId }).sort({ createdAt: -1 }).limit(12).lean(),
    ]);

    const tripMap = new Map(trips.map((t) => [String(t._id), t.tripName]));
    const enrichedDocs = documents.map((d) => enrichDocumentRecord(d, { tripNames: tripMap }));

    const upcomingTrips = trips.filter(
      (t) =>
        new Date(t.departureDate) >= todayStart &&
        t.status !== 'Completed' &&
        t.status !== 'Cancelled'
    );

    const expiredCount = enrichedDocs.filter((d) => d.status === 'Expired').length;
    const expiring30Count = enrichedDocs.filter(
      (d) => d.alertTier === 'within_7_days' || d.alertTier === 'within_30_days'
    ).length;
    const expiring60Count = enrichedDocs.filter((d) => d.alertTier === 'within_60_days').length;
    const missingDocsCount = enrichedDocs.filter((d) => d.status === 'Missing').length;
    const validDocsCount = enrichedDocs.filter(
      (d) => d.status === 'Valid' && d.alertTier === 'valid'
    ).length;
    const pendingVerificationCount = enrichedDocs.filter(
      (d) => d.status === 'Pending Verification'
    ).length;

    const documentsPending = missingDocsCount + pendingVerificationCount + pendingChecklistCount;
    const documentsExpiringSoon = expiredCount + expiring30Count + expiring60Count;

    // Trip readiness distribution for analytics chart
    const readinessByTrip = await Promise.all(
      trips
        .filter((t) => t.status !== 'Cancelled')
        .slice(0, 6)
        .map(async (t) => {
          const summary = await getTripReadinessSummary(t);
          return {
            tripId: String(t._id),
            tripName: t.tripName.length > 22 ? `${t.tripName.slice(0, 22)}…` : t.tripName,
            score: summary.readiness.score,
            completed: summary.readiness.completedRequired,
            pending: summary.readiness.pendingRequired,
          };
        })
    );

    res.json({
      success: true,
      data: {
        stats: {
          totalTrips: trips.length,
          upcomingTrips: upcomingTrips.length,
          documentsPending,
          documentsExpiringSoon,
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
        readinessByTrip,
        recentActivity: activities.map((a) => ({
          _id: String(a._id),
          tripId: a.tripId ? String(a.tripId) : null,
          tripName: a.tripId ? tripMap.get(String(a.tripId)) : undefined,
          action: a.action,
          description: a.description,
          createdAt: a.createdAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getUpcomingTrips(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const trips = await Trip.find({
      userId,
      status: { $nin: ['Completed', 'Cancelled'] },
      departureDate: { $gte: todayStart },
    })
      .sort({ departureDate: 1 })
      .limit(6)
      .lean();

    const enriched = await Promise.all(
      trips.map(async (trip) => {
        const stats = await getTripReadinessSummary(trip);
        const daysUntilDeparture = Math.ceil(
          (new Date(trip.departureDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
        );
        return {
          ...trip,
          _id: String(trip._id),
          daysUntilDeparture,
          travellerCount: stats.travellerCount,
          documentCount: stats.documentCount,
          bookingCount: stats.bookingCount,
          readiness: stats.readiness,
        };
      })
    );

    res.json({
      success: true,
      data: { trips: enriched },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentAlerts(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const [trips, travellers, documents] = await Promise.all([
      Trip.find({ userId }).select('_id tripName status').lean(),
      Traveller.find({ userId }).select('_id fullName').lean(),
      TravelDocument.find({ userId }).lean(),
    ]);

    const tripNames = new Map(trips.map((t) => [String(t._id), t.tripName]));
    const activeTripIds = new Set(
      trips
        .filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled')
        .map((t) => String(t._id))
    );
    const travellerNames = new Map(travellers.map((t) => [String(t._id), t.fullName]));

    const enriched = documents
      .filter((d) => activeTripIds.has(String(d.tripId)))
      .map((d) => enrichDocumentRecord(d, { tripNames, travellerNames }));

    const expired = enriched.filter((d) => d.alertTier === 'expired');
    const within7Days = enriched.filter((d) => d.alertTier === 'within_7_days');
    const within30Days = enriched.filter(
      (d) => d.alertTier === 'within_7_days' || d.alertTier === 'within_30_days'
    );
    const within60Days = enriched.filter((d) => d.alertTier === 'within_60_days');
    const missing = enriched.filter((d) => d.alertTier === 'missing');

    res.json({
      success: true,
      data: {
        expired,
        within7Days,
        within30Days,
        within60Days,
        missing,
      },
    });
  } catch (err) {
    next(err);
  }
}
