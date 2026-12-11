import { z } from 'zod';
import { EXPENSE_CATEGORIES, SPLIT_METHODS } from '../models/Expense.js';
import { GROUP_CATEGORIES } from '../models/Group.js';
import { PAYMENT_METHODS, SETTLEMENT_STATUSES } from '../models/Settlement.js';
import { SUPPORTED_CURRENCIES } from '../utils/money.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  defaultCurrency: z.enum(SUPPORTED_CURRENCIES).optional().default('USD'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const initialMemberSchema = z.object({
  userId: z.string().optional(),
  email: z.string().trim().email('Invalid member email').toLowerCase().optional(),
  name: z.string().trim().min(1).max(80).optional(),
  role: z.enum(['admin', 'member']).optional().default('member'),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(100),
  description: z.string().trim().max(500).optional().default(''),
  category: z.enum(GROUP_CATEGORIES).optional().default('Other'),
  currency: z.enum(SUPPORTED_CURRENCIES).optional().default('USD'),
  members: z.array(initialMemberSchema).optional().default([]),
});

export const updateGroupSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  category: z.enum(GROUP_CATEGORIES).optional(),
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
  isArchived: z.boolean().optional(),
});

export const addMemberSchema = z
  .object({
    userId: z.string().optional(),
    email: z.string().trim().email('Valid email is required').toLowerCase().optional(),
    name: z.string().trim().min(2, 'Member name must be at least 2 characters').max(80).optional(),
    role: z.enum(['admin', 'member']).optional().default('member'),
    nickname: z.string().trim().max(50).optional(),
  })
  .refine((data) => Boolean(data.userId || data.email), {
    message: 'Provide either a userId or an email address to add a member',
  });

export const updateMemberRoleSchema = z.object({
  role: z.enum(['admin', 'member']),
  nickname: z.string().trim().max(50).optional(),
});

const splitInputSchema = z.object({
  member: z.string().min(1, 'Participant member ID is required'),
  amount: z.union([z.number(), z.string()]).optional(),
  amountCents: z.number().int().nonnegative().optional(),
  percentage: z.number().min(0).max(100).optional(),
  shares: z.number().min(0).optional(),
});

export const expenseSchema = z.object({
  title: z.string().trim().min(1, 'Expense title is required').max(140),
  notes: z.string().trim().max(500).optional().default(''),
  category: z.enum(EXPENSE_CATEGORIES).optional().default('Other'),
  amount: z.union([z.number(), z.string()]).refine((val) => Number(val) > 0, {
    message: 'Amount must be greater than zero',
  }),
  date: z.string().optional(),
  paidBy: z.string().min(1, 'Payer is required'),
  splitMethod: z.enum(SPLIT_METHODS).default('equal'),
  splits: z.array(splitInputSchema).min(1, 'At least one participant is required'),
});

export const expenseQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  paidBy: z.string().trim().optional(),
  participant: z.string().trim().optional(),
  splitMethod: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  minAmount: z.string().trim().optional(),
  maxAmount: z.string().trim().optional(),
  sortBy: z.enum(['date', 'amountCents', 'createdAt']).optional().default('date'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(15),
});

export const createSettlementSchema = z.object({
  from: z.string().min(1, 'Payer (from) is required'),
  to: z.string().min(1, 'Recipient (to) is required'),
  amount: z.union([z.number(), z.string()]).refine((val) => Number(val) > 0, {
    message: 'Settlement amount must be greater than zero',
  }),
  status: z.enum(SETTLEMENT_STATUSES).optional().default('completed'),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default('Bank Transfer'),
  notes: z.string().trim().max(300).optional().default(''),
});

export const updateSettlementSchema = z.object({
  amount: z
    .union([z.number(), z.string()])
    .refine((val) => Number(val) > 0, { message: 'Amount must be greater than zero' })
    .optional(),
  status: z.enum(SETTLEMENT_STATUSES).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  notes: z.string().trim().max(300).optional(),
});
