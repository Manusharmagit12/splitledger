import mongoose from 'mongoose';

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Travel',
  'Accommodation',
  'Utilities',
  'Groceries',
  'Entertainment',
  'Shopping',
  'Healthcare',
  'Other',
];

export const SPLIT_METHODS = ['equal', 'exact', 'percentage', 'shares'];

const expenseSplitSchema = new mongoose.Schema(
  {
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountCents: {
      type: Number,
      required: true,
      min: [0, 'Split amount cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Split amountCents must be an integer',
      },
    },
    percentage: {
      type: Number,
      min: 0,
      max: 100,
    },
    shares: {
      type: Number,
      min: 0,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      minlength: [1, 'Title is required'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: 'Other',
    },
    amountCents: {
      type: Number,
      required: true,
      min: [1, 'Expense amount must be greater than zero'],
      validate: {
        validator: Number.isInteger,
        message: 'amountCents must be an integer',
      },
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    splitMethod: {
      type: String,
      enum: SPLIT_METHODS,
      required: true,
      default: 'equal',
    },
    splits: {
      type: [expenseSplitSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one participant split is required',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

expenseSchema.index({ group: 1, date: -1, createdAt: -1 });
expenseSchema.index({ group: 1, category: 1, date: -1 });
expenseSchema.index({ group: 1, paidBy: 1, date: -1 });
expenseSchema.index({ 'splits.member': 1, date: -1 });
expenseSchema.index({ title: 'text', notes: 'text' });

export const Expense = mongoose.model('Expense', expenseSchema);
