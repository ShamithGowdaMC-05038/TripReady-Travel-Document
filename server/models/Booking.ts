import mongoose, { Schema, type Document as MongooseDocument, type Types } from 'mongoose';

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

export interface IBooking extends MongooseDocument {
  userId: Types.ObjectId;
  tripId: Types.ObjectId;
  bookingType: BookingType;
  providerName: string;
  confirmationNumber?: string;
  bookingDate?: Date;
  travelDate?: Date;
  referenceDetails?: string;
  documentId?: Types.ObjectId | null;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tripId: {
      type: Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    bookingType: {
      type: String,
      enum: BOOKING_TYPES,
      required: [true, 'Booking type is required'],
    },
    providerName: {
      type: String,
      required: [true, 'Provider name is required'],
      trim: true,
      maxlength: [120, 'Provider name cannot exceed 120 characters'],
    },
    confirmationNumber: {
      type: String,
      trim: true,
      maxlength: [80, 'Confirmation number cannot exceed 80 characters'],
      default: '',
    },
    bookingDate: {
      type: Date,
    },
    travelDate: {
      type: Date,
    },
    referenceDetails: {
      type: String,
      trim: true,
      maxlength: [1000, 'Reference details cannot exceed 1000 characters'],
      default: '',
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    status: {
      type: String,
      enum: ['Confirmed', 'Pending', 'Cancelled'],
      default: 'Confirmed',
    },
  },
  { timestamps: true }
);

bookingSchema.index({ tripId: 1, travelDate: 1 });

export const Booking =
  mongoose.models.Booking || mongoose.model<IBooking>('Booking', bookingSchema);
