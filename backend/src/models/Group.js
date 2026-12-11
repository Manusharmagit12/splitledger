import mongoose from 'mongoose';
import { SUPPORTED_CURRENCIES } from '../utils/money.js';

export const GROUP_CATEGORIES = [
  'Trip',
  'Home',
  'Couple',
  'Friends',
  'Work',
  'Event',
  'Other',
];

const groupMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      default: 'member',
    },
    nickname: {
      type: String,
      trim: true,
      maxlength: 50,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required'],
      trim: true,
      minlength: [2, 'Group name must be at least 2 characters'],
      maxlength: [100, 'Group name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    category: {
      type: String,
      enum: GROUP_CATEGORIES,
      default: 'Other',
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: 'USD',
      uppercase: true,
    },
    members: {
      type: [groupMemberSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'A group must have at least one member',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

groupSchema.index({ 'members.user': 1, isArchived: 1, updatedAt: -1 });
groupSchema.index({ createdBy: 1 });

export const Group = mongoose.model('Group', groupSchema);
