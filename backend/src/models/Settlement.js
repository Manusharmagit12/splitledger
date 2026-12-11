import mongoose from 'mongoose';

export const SETTLEMENT_STATUSES = ['pending', 'completed', 'cancelled'];
export const PAYMENT_METHODS = ['Bank Transfer', 'UPI', 'Cash', 'Card', 'PayPal', 'Other'];

const settlementSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountCents: {
      type: Number,
      required: true,
      min: [1, 'Settlement amount must be greater than zero'],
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
    status: {
      type: String,
      enum: SETTLEMENT_STATUSES,
      default: 'pending',
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'Bank Transfer',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: '',
    },
    settledAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

settlementSchema.index({ group: 1, status: 1, createdAt: -1 });
settlementSchema.index({ from: 1, status: 1 });
settlementSchema.index({ to: 1, status: 1 });

export const Settlement = mongoose.model('Settlement', settlementSchema);
