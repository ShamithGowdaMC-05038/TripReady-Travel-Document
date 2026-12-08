import mongoose, { Schema, type Document as MongooseDocument, type Types } from 'mongoose';

export interface IChecklistItem extends MongooseDocument {
  userId: Types.ObjectId;
  tripId: Types.ObjectId;
  travellerId?: Types.ObjectId | null;
  itemName: string;
  category: string;
  description?: string;
  isRequired: boolean;
  isCompleted: boolean;
  dueDate?: Date;
  isCustom: boolean;
  isSuggested: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const checklistItemSchema = new Schema<IChecklistItem>(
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
    itemName: {
      type: String,
      required: [true, 'Checklist item name is required'],
      trim: true,
      maxlength: [160, 'Item name cannot exceed 160 characters'],
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'Other Documents',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [800, 'Description cannot exceed 800 characters'],
      default: '',
    },
    isRequired: {
      type: Boolean,
      default: true,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    dueDate: {
      type: Date,
    },
    isCustom: {
      type: Boolean,
      default: false,
    },
    isSuggested: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

checklistItemSchema.index({ tripId: 1, travellerId: 1 });

export const ChecklistItem =
  mongoose.models.ChecklistItem ||
  mongoose.model<IChecklistItem>('ChecklistItem', checklistItemSchema);
