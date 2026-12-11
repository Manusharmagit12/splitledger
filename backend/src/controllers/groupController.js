import mongoose from 'mongoose';
import { Group } from '../models/Group.js';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { User, pickAvatarColor } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { getGroupSummary } from '../services/balanceService.js';
import { cacheService } from '../services/cacheService.js';

async function resolveOrCreateMemberUser({ userId, email, name }) {
  if (userId) {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new ApiError(400, 'Invalid userId');
    }
    const existing = await User.findById(userId);
    if (!existing) {
      throw new ApiError(404, 'Specified user was not found');
    }
    return existing;
  }

  const normalizedEmail = email.trim().toLowerCase();
  let user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    const fallbackName =
      name?.trim() ||
      normalizedEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    user = await User.create({
      name: fallbackName,
      email: normalizedEmail,
      status: 'invited',
      avatarColor: pickAvatarColor(normalizedEmail),
    });
  }
  return user;
}

export async function listGroups(req, res, next) {
  try {
    const userId = req.user._id;
    const includeArchived = req.query.includeArchived === 'true';
    const search = String(req.query.search || '').trim().toLowerCase();

    const filter = {
      'members.user': userId,
      ...(includeArchived ? {} : { isArchived: false }),
    };

    const groups = await Group.find(filter)
      .populate('members.user', 'name email avatarColor status')
      .sort({ updatedAt: -1 })
      .lean();

    const filtered = search
      ? groups.filter(
          (g) =>
            g.name.toLowerCase().includes(search) ||
            (g.description || '').toLowerCase().includes(search) ||
            g.category.toLowerCase().includes(search)
        )
      : groups;

    const enriched = await Promise.all(
      filtered.map(async (group) => {
        const { data: summary } = await getGroupSummary(group);
        const myBalance = summary.memberBalances.find(
          (m) => String(m.userId) === String(userId)
        );
        const myMembership = group.members.find(
          (m) => String(m.user?._id || m.user) === String(userId)
        );

        return {
          ...group,
          myRole: myMembership?.role || 'member',
          summary: {
            totalSpent: summary.totalSpent,
            totalSpentCents: summary.totalSpentCents,
            expenseCount: summary.expenseCount,
            pendingSettlementsCount: summary.pendingSettlementsCount,
            outstandingDebt: summary.outstandingDebt,
            myNetBalance: myBalance?.netBalance || 0,
            myNetBalanceCents: myBalance?.netBalanceCents || 0,
          },
        };
      })
    );

    res.json({
      success: true,
      data: { groups: enriched },
    });
  } catch (err) {
    next(err);
  }
}

export async function createGroup(req, res, next) {
  try {
    const { name, description, category, currency, members } = req.body;
    const creatorId = String(req.user._id);

    const memberEntries = new Map();
    memberEntries.set(creatorId, {
      user: req.user._id,
      role: 'admin',
    });

    for (const m of members || []) {
      if (!m.userId && !m.email) continue;
      const memberUser = await resolveOrCreateMemberUser(m);
      const idStr = String(memberUser._id);
      if (!memberEntries.has(idStr)) {
        memberEntries.set(idStr, {
          user: memberUser._id,
          role: m.role || 'member',
        });
      }
    }

    const group = await Group.create({
      name,
      description,
      category,
      currency,
      members: Array.from(memberEntries.values()),
      createdBy: req.user._id,
    });

    const populated = await Group.findById(group._id).populate(
      'members.user',
      'name email avatarColor status'
    );

    const { data: summary } = await getGroupSummary(populated, { bypassCache: true });
    await cacheService.invalidateGroup(group._id, Array.from(memberEntries.keys()));

    res.status(201).json({
      success: true,
      data: {
        group: populated,
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getGroupDetail(req, res, next) {
  try {
    const bypassCache = req.query.refresh === 'true';
    const { data: summary, cacheHit } = await getGroupSummary(req.group, { bypassCache });

    res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
    res.json({
      success: true,
      data: {
        group: req.group,
        myRole: req.groupMembership.role,
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateGroup(req, res, next) {
  try {
    const allowed = ['name', 'description', 'category', 'currency', 'isArchived'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        req.group[key] = req.body[key];
      }
    }
    await req.group.save();

    const memberIds = req.group.members.map((m) => String(m.user?._id || m.user));
    await cacheService.invalidateGroup(req.group._id, memberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.json({
      success: true,
      data: {
        group: req.group,
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteGroup(req, res, next) {
  try {
    const groupId = req.group._id;
    const memberIds = req.group.members.map((m) => String(m.user?._id || m.user));

    await Promise.all([
      Expense.deleteMany({ group: groupId }),
      Settlement.deleteMany({ group: groupId }),
      Group.deleteOne({ _id: groupId }),
    ]);

    await cacheService.invalidateGroup(groupId, memberIds);

    res.json({
      success: true,
      message: 'Group and all associated records deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function addMember(req, res, next) {
  try {
    const memberUser = await resolveOrCreateMemberUser(req.body);
    const targetId = String(memberUser._id);

    const alreadyMember = req.group.members.some(
      (m) => String(m.user?._id || m.user) === targetId
    );
    if (alreadyMember) {
      throw new ApiError(409, `${memberUser.name} is already a member of this group`);
    }

    req.group.members.push({
      user: memberUser._id,
      role: req.body.role || 'member',
      nickname: req.body.nickname,
    });
    await req.group.save();

    await req.group.populate('members.user', 'name email avatarColor status');
    const memberIds = req.group.members.map((m) => String(m.user?._id || m.user));
    await cacheService.invalidateGroup(req.group._id, memberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.status(201).json({
      success: true,
      data: {
        group: req.group,
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateMemberRole(req, res, next) {
  try {
    const targetUserId = req.params.userId;
    const member = req.group.members.find(
      (m) => String(m.user?._id || m.user) === targetUserId
    );

    if (!member) {
      throw new ApiError(404, 'Member not found in this group');
    }

    if (member.role === 'admin' && req.body.role === 'member') {
      const adminCount = req.group.members.filter((m) => m.role === 'admin').length;
      if (adminCount <= 1) {
        throw new ApiError(400, 'Group must have at least one admin');
      }
    }

    member.role = req.body.role;
    if (req.body.nickname !== undefined) {
      member.nickname = req.body.nickname;
    }

    await req.group.save();
    const memberIds = req.group.members.map((m) => String(m.user?._id || m.user));
    await cacheService.invalidateGroup(req.group._id, memberIds);
    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });

    res.json({
      success: true,
      data: { group: req.group, summary },
    });
  } catch (err) {
    next(err);
  }
}

export async function removeMember(req, res, next) {
  try {
    const targetUserId = req.params.userId;
    const member = req.group.members.find(
      (m) => String(m.user?._id || m.user) === targetUserId
    );

    if (!member) {
      throw new ApiError(404, 'Member not found in this group');
    }

    if (req.group.members.length <= 1) {
      throw new ApiError(400, 'Cannot remove the last member of a group. Delete the group instead.');
    }

    if (member.role === 'admin') {
      const adminCount = req.group.members.filter((m) => m.role === 'admin').length;
      if (adminCount <= 1) {
        throw new ApiError(400, 'Assign another admin before removing the sole admin');
      }
    }

    const { data: summary } = await getGroupSummary(req.group, { bypassCache: true });
    const memberStat = summary.memberBalances.find((m) => String(m.userId) === targetUserId);

    if (memberStat && memberStat.netBalanceCents !== 0) {
      throw new ApiError(
        400,
        'Cannot remove a member with an unsettled balance. Settle their balance first.'
      );
    }

    const hasPendingSettlement = await Settlement.exists({
      group: req.group._id,
      status: 'pending',
      $or: [{ from: targetUserId }, { to: targetUserId }],
    });
    if (hasPendingSettlement) {
      throw new ApiError(
        400,
        'Cannot remove a member involved in pending settlements. Complete or cancel them first.'
      );
    }

    req.group.members = req.group.members.filter(
      (m) => String(m.user?._id || m.user) !== targetUserId
    );
    await req.group.save();

    const memberIds = [...req.group.members.map((m) => String(m.user?._id || m.user)), targetUserId];
    await cacheService.invalidateGroup(req.group._id, memberIds);
    const { data: updatedSummary } = await getGroupSummary(req.group, { bypassCache: true });

    res.json({
      success: true,
      data: { group: req.group, summary: updatedSummary },
    });
  } catch (err) {
    next(err);
  }
}
