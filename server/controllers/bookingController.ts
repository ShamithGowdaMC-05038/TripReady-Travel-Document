import type { Response, NextFunction } from 'express';
import { Trip } from '../models/Trip.ts';
import { Booking } from '../models/Booking.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { ApiError } from '../middleware/errorHandler.ts';
import { getTripReadinessSummary, logActivity } from '../services/tripService.ts';

export async function listTripBookings(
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

    const bookings = await Booking.find({ tripId, userId })
      .sort({ travelDate: 1, createdAt: -1 })
      .lean();
    const summary = await getTripReadinessSummary(trip);

    res.json({
      success: true,
      data: {
        bookings: bookings.map((b) => ({
          ...b,
          _id: String(b._id),
          tripId: String(b.tripId),
          documentId: b.documentId ? String(b.documentId) : null,
        })),
        missingExpectedBookings: summary.readiness.missingExpectedBookings,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllUserBookings(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const [bookings, trips] = await Promise.all([
      Booking.find({ userId }).sort({ travelDate: 1, createdAt: -1 }).lean(),
      Trip.find({ userId }).select('_id tripName destinationCity destinationCountry').lean(),
    ]);

    const tripMap = new Map(
      trips.map((t) => [
        String(t._id),
        {
          tripName: t.tripName,
          destination: `${t.destinationCity}, ${t.destinationCountry}`,
        },
      ])
    );

    res.json({
      success: true,
      data: {
        bookings: bookings.map((b) => {
          const tripInfo = tripMap.get(String(b.tripId));
          return {
            ...b,
            _id: String(b._id),
            tripId: String(b.tripId),
            tripName: tripInfo?.tripName || 'Unknown Trip',
            destination: tripInfo?.destination || '',
            documentId: b.documentId ? String(b.documentId) : null,
          };
        }),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createBooking(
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
      bookingType,
      providerName,
      confirmationNumber,
      bookingDate,
      travelDate,
      referenceDetails,
      documentId,
      status,
    } = req.body;

    const booking = await Booking.create({
      userId,
      tripId,
      bookingType,
      providerName: String(providerName).trim(),
      confirmationNumber: confirmationNumber ? String(confirmationNumber).trim() : '',
      bookingDate: bookingDate ? new Date(bookingDate) : undefined,
      travelDate: travelDate ? new Date(travelDate) : undefined,
      referenceDetails: referenceDetails ? String(referenceDetails).trim() : '',
      documentId: documentId || null,
      status: status || 'Confirmed',
    });

    await logActivity({
      userId,
      tripId,
      action: 'Booking Added',
      description: `Added ${booking.bookingType} booking with ${booking.providerName}.`,
    });

    const summary = await getTripReadinessSummary(trip);

    res.status(201).json({
      success: true,
      message: 'Booking saved successfully.',
      data: {
        booking: {
          ...booking.toObject(),
          _id: String(booking._id),
          tripId: String(booking.tripId),
        },
        missingExpectedBookings: summary.readiness.missingExpectedBookings,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateBooking(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const booking = await Booking.findOne({ _id: id, userId });
    if (!booking) {
      throw new ApiError(404, 'Booking not found or you do not have access to it.');
    }

    const {
      bookingType,
      providerName,
      confirmationNumber,
      bookingDate,
      travelDate,
      referenceDetails,
      status,
    } = req.body;

    if (bookingType !== undefined) booking.bookingType = bookingType;
    if (providerName !== undefined) booking.providerName = String(providerName).trim();
    if (confirmationNumber !== undefined) {
      booking.confirmationNumber = String(confirmationNumber).trim();
    }
    if (bookingDate !== undefined) {
      booking.bookingDate = bookingDate ? new Date(bookingDate) : undefined;
    }
    if (travelDate !== undefined) {
      booking.travelDate = travelDate ? new Date(travelDate) : undefined;
    }
    if (referenceDetails !== undefined) {
      booking.referenceDetails = String(referenceDetails).trim();
    }
    if (status !== undefined) booking.status = status;

    await booking.save();
    await logActivity({
      userId,
      tripId: String(booking.tripId),
      action: 'Booking Updated',
      description: `Updated ${booking.bookingType} booking (${booking.providerName}).`,
    });

    res.json({
      success: true,
      message: 'Booking updated successfully.',
      data: {
        booking: {
          ...booking.toObject(),
          _id: String(booking._id),
          tripId: String(booking.tripId),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteBooking(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;

    const booking = await Booking.findOne({ _id: id, userId }).lean();
    if (!booking) {
      throw new ApiError(404, 'Booking not found or you do not have access to it.');
    }

    await Booking.deleteOne({ _id: id, userId });
    await logActivity({
      userId,
      tripId: String(booking.tripId),
      action: 'Booking Deleted',
      description: `Removed ${booking.bookingType} booking (${booking.providerName}).`,
    });

    res.json({
      success: true,
      message: 'Booking deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}
