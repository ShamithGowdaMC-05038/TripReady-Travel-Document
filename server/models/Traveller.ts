import mongoose, { Schema, type Document as MongooseDocument, type Types } from 'mongoose';

export interface ITraveller extends MongooseDocument {
  userId: Types.ObjectId;
  tripId: Types.ObjectId;
  fullName: string;
  dateOfBirth?: Date;
  nationality: string;
  passportNumber?: string;
  passportExpiryDate?: Date;
  relationship: string;
  contactInfo?: string;
  createdAt: Date;
  updatedAt: Date;
}

const travellerSchema = new Schema<ITraveller>(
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
    fullName: {
      type: String,
      required: [true, 'Traveller full name is required'],
      trim: true,
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    dateOfBirth: {
      type: Date,
    },
    nationality: {
      type: String,
      required: [true, 'Nationality is required'],
      trim: true,
      maxlength: [80, 'Nationality cannot exceed 80 characters'],
    },
    passportNumber: {
      type: String,
      trim: true,
      maxlength: [40, 'Passport number cannot exceed 40 characters'],
      default: '',
    },
    passportExpiryDate: {
      type: Date,
    },
    relationship: {
      type: String,
      required: [true, 'Relationship is required'],
      trim: true,
      default: 'Self',
      maxlength: [60, 'Relationship cannot exceed 60 characters'],
    },
    contactInfo: {
      type: String,
      trim: true,
      maxlength: [120, 'Contact information cannot exceed 120 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

travellerSchema.index({ tripId: 1, fullName: 1 });

export const Traveller =
  mongoose.models.Traveller || mongoose.model<ITraveller>('Traveller', travellerSchema);
