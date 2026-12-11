import mongoose from 'mongoose';
import { Group } from '../models/Group.js';
import { Settlement } from '../models/Settlement.js';
import { ApiError } from '../utils/ApiError.js';
import { toAmount, toCents } from '../utils/money.js';
import { getGroupSummary } from '../services/balanceService.js';
import { cacheService } from '../services/cacheService.js';

function formatSettlement(item) {
  const obj = typeof item.toObject === 'function' ? item.toObject() : item;
  return {
    ...obj,
    amount: toAmount(obj.amountCents),
  };
}

export async function listGroupSettlements(req, res, next) {
  try {
    const { status } = req.query;
    const filter = { group: req.group._id };
    if (status && status !== 'ALL') {
      filter.status = status;
    }

    const settlements = await Settlement.find(filter)
      .populate('from', 'name email avatarColor')
      .populate('to', 'name email avatarColor')
      .populate('createdBy', 'name email')
      .populate('confirmedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: {
        settlements: settlements.map(formatSettlement),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listMySettlements(req, res, next) {
  try {
    const userId = req.user._id;
    const { status } = req.query;

    const groups = await Group.find({ 'members.user': userId })
      .populate('members.user', 'name email avatarColor status')
      .lean();

    const groupIds = groups.map((g) => g._id);
    const filter = {
      group: { $in: groupIds },
      $or: [{ from: userId }, { to: userId }],
    };
    if (status && status !== 'ALL') {
      filter.status = status;
    }

    const [settlements, groupSummaries] = await Promise.all([
      Settlement.find(filter)
        .populate('group', 'name currency category')
        .populate('from', 'name email avatarColor')
        .populate('to', 'name email avatarColor')
        .sort({ createdAt: -1 })
        .lean(),
      Promise.all(
        groups.map(async (g) => {
          const { data: summary } = await getGroupSummary(g);
          return { group: g, summary };
        })
      ),
    ]);

    const suggestedForMe = [];
    for (const { group, summary } of groupSummaries) {
      for (const s of summary.suggestedSettlements) {
        if (String(s.from) === String(userId) || String(s.to) === String(userId)) {
          suggestedForMe.push({
            ...s,
            groupId: String(group._id),
            groupName: group.name,
            currency: group.currency,
            direction: String(s.from) === String(userId) ? 'outgoing' : 'incoming',
          });
        }
      }
    }

    res.json({
      success: true,
      data: {
        settlements: settlements.map(formatSettlement),
        suggestedSettlements: suggestedForMe,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createSettlement(req, res, next) {
  try {
    const { from, to, amount, status, paymentMethod, notes } = req.body;
    const groupMemberIds = req.group.members.map((m) => String(m.user?._id || m.user));

    if (!groupMemberIds.includes(String(from)) || !groupMemberIds.includes(String(to))) {
      throw new ApiError(400, 'Both payer and recipient must be members of the group');
    }

    if (String(from) === String(to)) {
      throw new ApiError(400, 'Payer and recipient cannot be the same member');
    }

    const amountCents = toCents(amount, 'amount');
    const finalStatus = status || 'completed';

    const settlement = await Settlement.create({
      group: req.group._id,
      from,
      to,
      amountCents,
      currency: req.group.currency,
      status: finalStatus,
      paymentMethod,
      notes,
      settledAt: finalStatus === 'completed' ? new Date() : null,
      createdBy: req.user._id,
      confirmedBy: finalStatus === 'completed' ? req.user._id : null,
    });

    const populated = await Settlement.findById(settlement._id)
      .populate('from', 'name email avatarColor')
      .populate('to', 'name email avatarColor')
      .populate('createdBy', 'name email')
      .populate('confirmedBy', 'name email');

    await cacheService.invalidateGroup(req.group._id, groupMemberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.status(201).json({
      success: true,
      data: {
        settlement: formatSettlement(populated),
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSettlement(req, res, next) {
  try {
    const { settlementId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(settlementId)) {
      throw new ApiError(400, 'Invalid settlement ID');
    }

    const settlement = await Settlement.findOne({ _id: settlementId, group: req.group._id });
    if (!settlement) {
      throw new ApiError(404, 'Settlement record not found');
    }

    const userId = String(req.user._id);
    const isAdmin = req.groupMembership.role === 'admin' || req.user.role === 'admin';
    const isInvolved =
      String(settlement.from) === userId ||
      String(settlement.to) === userId ||
      String(settlement.createdBy) === userId;

    if (!isAdmin && !isInvolved) {
      throw new ApiError(403, 'You do not have permission to update this settlement');
    }

    if (req.body.amount !== undefined) {
      settlement.amountCents = toCents(req.body.amount, 'amount');
    }
    if (req.body.paymentMethod !== undefined) {
      settlement.paymentMethod = req.body.paymentMethod;
    }
    if (req.body.notes !== undefined) {
      settlement.notes = req.body.notes;
    }
    if (req.body.status !== undefined) {
      settlement.status = req.body.status;
      if (req.body.status === 'completed') {
        settlement.settledAt = settlement.settledAt || new Date();
        settlement.confirmedBy = req.user._id;
      } else {
        settlement.settledAt = null;
        settlement.confirmedBy = null;
      }
    }

    await settlement.save();

    const populated = await Settlement.findById(settlement._id)
      .populate('from', 'name email avatarColor')
      .populate('to', 'name email avatarColor')
      .populate('createdBy', 'name email')
      .populate('confirmedBy', 'name email');

    const groupMemberIds = req.group.members.map((m) => String(m.user?._id || m.user));
    await cacheService.invalidateGroup(req.group._id, groupMemberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.json({
      success: true,
      data: {
        settlement: formatSettlement(populated),
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteSettlement(req, res, next) {
  try {
    const { settlementId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(settlementId)) {
      throw new ApiError(400, 'Invalid settlement ID');
    }

    const settlement = await Settlement.findOne({ _id: settlementId, group: req.group._id });
    if (!settlement) {
      throw new ApiError(404, 'Settlement record not found');
    }

    const userId = String(req.user._id);
    const isAdmin = req.groupMembership.role === 'admin' || req.user.role === 'admin';
    const isInvolved =
      String(settlement.from) === userId ||
      String(settlement.to) === userId ||
      String(settlement.createdBy) === userId;

    if (!isAdmin && !isInvolved) {
      throw new ApiError(403, 'You do not have permission to delete this settlement');
    }

    await Settlement.deleteOne({ _id: settlement._id });

    const groupMemberIds = req.group.members.map((m) => String(m.user?._id || m.user));
    await cacheService.invalidateGroup(req.group._id, groupMemberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.json({
      success: true,
      message: 'Settlement deleted successfully',
      data: { summary },
    });
  } catch (err) {
    next(err);
  }
}
