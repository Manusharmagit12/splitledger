import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { ApiError } from '../utils/ApiError.js';
import { toAmount, toCents } from '../utils/money.js';
import { computeSplits, getGroupSummary } from '../services/balanceService.js';
import { cacheService } from '../services/cacheService.js';

function formatExpense(exp) {
  const obj = typeof exp.toObject === 'function' ? exp.toObject() : exp;
  return {
    ...obj,
    amount: toAmount(obj.amountCents),
    splits: (obj.splits || []).map((s) => ({
      ...s,
      amount: toAmount(s.amountCents),
    })),
  };
}

export async function listExpenses(req, res, next) {
  try {
    const groupId = req.group._id;
    const {
      search,
      category,
      paidBy,
      participant,
      splitMethod,
      startDate,
      endDate,
      minAmount,
      maxAmount,
      sortBy,
      sortOrder,
      page,
      limit,
    } = req.validatedQuery;

    const filter = { group: groupId };

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ title: regex }, { notes: regex }, { category: regex }];
    }

    if (category && category !== 'ALL') {
      filter.category = category;
    }

    if (paidBy && mongoose.Types.ObjectId.isValid(paidBy)) {
      filter.paidBy = new mongoose.Types.ObjectId(paidBy);
    }

    if (participant && mongoose.Types.ObjectId.isValid(participant)) {
      filter['splits.member'] = new mongoose.Types.ObjectId(participant);
    }

    if (splitMethod && splitMethod !== 'ALL') {
      filter.splitMethod = splitMethod;
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        const d = new Date(startDate);
        if (!Number.isNaN(d.getTime())) filter.date.$gte = d;
      }
      if (endDate) {
        const d = new Date(endDate);
        if (!Number.isNaN(d.getTime())) {
          d.setUTCHours(23, 59, 59, 999);
          filter.date.$lte = d;
        }
      }
      if (Object.keys(filter.date).length === 0) delete filter.date;
    }

    if (minAmount || maxAmount) {
      filter.amountCents = {};
      if (minAmount !== undefined && minAmount !== '') {
        filter.amountCents.$gte = toCents(minAmount, 'minAmount');
      }
      if (maxAmount !== undefined && maxAmount !== '') {
        filter.amountCents.$lte = toCents(maxAmount, 'maxAmount');
      }
      if (Object.keys(filter.amountCents).length === 0) delete filter.amountCents;
    }

    const sortDir = sortOrder === 'asc' ? 1 : -1;
    const sortSpec = { [sortBy]: sortDir, createdAt: -1 };
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Expense.find(filter)
        .populate('paidBy', 'name email avatarColor')
        .populate('splits.member', 'name email avatarColor')
        .populate('createdBy', 'name email')
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .lean(),
      Expense.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        expenses: items.map(formatExpense),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createExpense(req, res, next) {
  try {
    const { title, notes, category, amount, date, paidBy, splitMethod, splits } = req.body;
    const groupMemberIds = req.group.members.map((m) => String(m.user?._id || m.user));

    if (!groupMemberIds.includes(String(paidBy))) {
      throw new ApiError(400, 'Payer must be a member of this group');
    }

    const amountCents = toCents(amount, 'amount');
    const computedSplits = computeSplits({
      amountCents,
      splitMethod,
      splitsInput: splits,
      groupMemberIds,
    });

    const parsedDate = date ? new Date(date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      throw new ApiError(400, 'Invalid expense date');
    }

    const expense = await Expense.create({
      group: req.group._id,
      title,
      notes,
      category,
      amountCents,
      currency: req.group.currency,
      date: parsedDate,
      paidBy,
      splitMethod,
      splits: computedSplits,
      createdBy: req.user._id,
    });

    const populated = await Expense.findById(expense._id)
      .populate('paidBy', 'name email avatarColor')
      .populate('splits.member', 'name email avatarColor')
      .populate('createdBy', 'name email');

    await cacheService.invalidateGroup(req.group._id, groupMemberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.status(201).json({
      success: true,
      data: {
        expense: formatExpense(populated),
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateExpense(req, res, next) {
  try {
    const { expenseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      throw new ApiError(400, 'Invalid expense ID');
    }

    const expense = await Expense.findOne({ _id: expenseId, group: req.group._id });
    if (!expense) {
      throw new ApiError(404, 'Expense not found in this group');
    }

    const userId = String(req.user._id);
    const isGroupAdmin = req.groupMembership.role === 'admin' || req.user.role === 'admin';
    const isCreatorOrPayer =
      String(expense.createdBy) === userId || String(expense.paidBy) === userId;

    if (!isGroupAdmin && !isCreatorOrPayer) {
      throw new ApiError(403, 'Only group admins or the expense creator/payer can edit this expense');
    }

    const { title, notes, category, amount, date, paidBy, splitMethod, splits } = req.body;
    const groupMemberIds = req.group.members.map((m) => String(m.user?._id || m.user));

    if (!groupMemberIds.includes(String(paidBy))) {
      throw new ApiError(400, 'Payer must be a member of this group');
    }

    const amountCents = toCents(amount, 'amount');
    const computedSplits = computeSplits({
      amountCents,
      splitMethod,
      splitsInput: splits,
      groupMemberIds,
    });

    const parsedDate = date ? new Date(date) : expense.date;
    if (Number.isNaN(parsedDate.getTime())) {
      throw new ApiError(400, 'Invalid expense date');
    }

    expense.title = title;
    expense.notes = notes;
    expense.category = category;
    expense.amountCents = amountCents;
    expense.date = parsedDate;
    expense.paidBy = paidBy;
    expense.splitMethod = splitMethod;
    expense.splits = computedSplits;
    expense.updatedBy = req.user._id;

    await expense.save();

    const populated = await Expense.findById(expense._id)
      .populate('paidBy', 'name email avatarColor')
      .populate('splits.member', 'name email avatarColor')
      .populate('createdBy', 'name email');

    await cacheService.invalidateGroup(req.group._id, groupMemberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.json({
      success: true,
      data: {
        expense: formatExpense(populated),
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteExpense(req, res, next) {
  try {
    const { expenseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      throw new ApiError(400, 'Invalid expense ID');
    }

    const expense = await Expense.findOne({ _id: expenseId, group: req.group._id });
    if (!expense) {
      throw new ApiError(404, 'Expense not found in this group');
    }

    const userId = String(req.user._id);
    const isGroupAdmin = req.groupMembership.role === 'admin' || req.user.role === 'admin';
    const isCreatorOrPayer =
      String(expense.createdBy) === userId || String(expense.paidBy) === userId;

    if (!isGroupAdmin && !isCreatorOrPayer) {
      throw new ApiError(403, 'Only group admins or the expense creator/payer can delete this expense');
    }

    await Expense.deleteOne({ _id: expense._id });

    const groupMemberIds = req.group.members.map((m) => String(m.user?._id || m.user));
    await cacheService.invalidateGroup(req.group._id, groupMemberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.json({
      success: true,
      message: 'Expense deleted successfully',
      data: { summary },
    });
  } catch (err) {
    next(err);
  }
}
