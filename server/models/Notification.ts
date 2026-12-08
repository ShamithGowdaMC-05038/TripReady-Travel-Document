import mongoose, { Schema, type Document as MongooseDocument, type Types } from 'mongoose';

export type NotificationType =
  | 'expired'
  | 'expiring_7'
  | 'expiring_30'
  | 'expiring_60'
  | 'missing_document'
  | 'missing_booking'
  | 'info';

export interface INotification extends MongooseDocument {
  userId: Types.ObjectId;
  tripId?: Types.ObjectId | null;
  travellerId?: Types.ObjectId | null;
  documentId?: Types.ObjectId | null;
  alertKey?: string;
  title: string;
  message: string;
  notificationType: NotificationType;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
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
      default: null,
    },
    travellerId: {
      type: Schema.Types.ObjectId,
      ref: 'Traveller',
      default: null,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    alertKey: {
      type: String,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    notificationType: {
      type: String,
      enum: [
        'expired',
        'expiring_7',
        'expiring_30',
        'expiring_60',
        'missing_document',
        'missing_booking',
        'info',
      ],
      default: 'info',
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', notificationSchema);
