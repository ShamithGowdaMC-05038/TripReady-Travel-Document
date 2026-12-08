import mongoose, { Schema, type Document as MongooseDocument, type Types } from 'mongoose';

export const DOCUMENT_TYPES = [
  'Passport',
  'Visa',
  'National ID',
  'Travel Insurance',
  'Flight Ticket',
  'Hotel Confirmation',
  'Return Ticket',
  'Vaccination Certificate',
  'Driving Licence',
  'Other Documents',
] as const;

export type DocumentCategory = (typeof DOCUMENT_TYPES)[number];

export interface ITravelDocument extends MongooseDocument {
  userId: Types.ObjectId;
  tripId: Types.ObjectId;
  travellerId?: Types.ObjectId | null;
  documentName: string;
  documentType: DocumentCategory;
  documentNumber?: string;
  issueDate?: Date;
  expiryDate?: Date;
  filePath?: string;
  originalFileName?: string;
  mimeType?: string;
  fileSize?: number;
  isMissing?: boolean;
  verificationStatus: 'Verified' | 'Pending Verification';
  status: 'Valid' | 'Expiring Soon' | 'Expired' | 'Missing' | 'Pending Verification';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<ITravelDocument>(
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
    travellerId: {
      type: Schema.Types.ObjectId,
      ref: 'Traveller',
      default: null,
      index: true,
    },
    documentName: {
      type: String,
      required: [true, 'Document name is required'],
      trim: true,
      maxlength: [140, 'Document name cannot exceed 140 characters'],
    },
    documentType: {
      type: String,
      enum: DOCUMENT_TYPES,
      required: [true, 'Document type is required'],
    },
    documentNumber: {
      type: String,
      trim: true,
      maxlength: [60, 'Document number cannot exceed 60 characters'],
      default: '',
    },
    issueDate: {
      type: Date,
    },
    expiryDate: {
      type: Date,
      index: true,
    },
    filePath: {
      type: String,
      default: '',
    },
    originalFileName: {
      type: String,
      default: '',
    },
    mimeType: {
      type: String,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    isMissing: {
      type: Boolean,
      default: false,
    },
    verificationStatus: {
      type: String,
      enum: ['Verified', 'Pending Verification'],
      default: 'Verified',
    },
    status: {
      type: String,
      enum: ['Valid', 'Expiring Soon', 'Expired', 'Missing', 'Pending Verification'],
      default: 'Valid',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1500, 'Notes cannot exceed 1500 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

documentSchema.index({ userId: 1, expiryDate: 1 });
documentSchema.index({ tripId: 1, travellerId: 1 });

export const TravelDocument =
  mongoose.models.Document || mongoose.model<ITravelDocument>('Document', documentSchema);
