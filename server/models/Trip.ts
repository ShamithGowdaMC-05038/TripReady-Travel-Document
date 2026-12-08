import mongoose, { Schema, type Document as MongooseDocument, type Types } from 'mongoose';

export type TripPurpose = 'Tourism' | 'Business' | 'Education' | 'Family' | 'Other';
export type TravelType = 'Domestic' | 'International';
export type TripStatus = 'Planning' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled';

export interface ITrip extends MongooseDocument {
  userId: Types.ObjectId;
  tripName: string;
  destinationCountry: string;
  destinationCity: string;
  departureDate: Date;
  returnDate: Date;
  purpose: TripPurpose;
  travelType: TravelType;
  status: TripStatus;
  notes?: string;
  isDemoData?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const tripSchema = new Schema<ITrip>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tripName: {
      type: String,
      required: [true, 'Trip name is required'],
      trim: true,
      maxlength: [120, 'Trip name cannot exceed 120 characters'],
    },
    destinationCountry: {
      type: String,
      required: [true, 'Destination country is required'],
      trim: true,
      maxlength: [80, 'Destination country cannot exceed 80 characters'],
    },
    destinationCity: {
      type: String,
      required: [true, 'Destination city is required'],
      trim: true,
      maxlength: [80, 'Destination city cannot exceed 80 characters'],
    },
    departureDate: {
      type: Date,
      required: [true, 'Departure date is required'],
      index: true,
    },
    returnDate: {
      type: Date,
      required: [true, 'Return date is required'],
    },
    purpose: {
      type: String,
      enum: ['Tourism', 'Business', 'Education', 'Family', 'Other'],
      default: 'Tourism',
    },
    travelType: {
      type: String,
      enum: ['Domestic', 'International'],
      default: 'International',
    },
    status: {
      type: String,
      enum: ['Planning', 'Preparing', 'Ready', 'Completed', 'Cancelled'],
      default: 'Planning',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Notes cannot exceed 2000 characters'],
      default: '',
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

tripSchema.index({ userId: 1, departureDate: 1 });

export const Trip = mongoose.models.Trip || mongoose.model<ITrip>('Trip', tripSchema);
