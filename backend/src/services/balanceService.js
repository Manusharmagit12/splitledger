import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { ApiError } from '../utils/ApiError.js';
import { toAmount, toCents } from '../utils/money.js';
import { cacheService } from './cacheService.js';

/**
 * Distribute integer cents proportionally using Hamilton / largest-remainder method
 * so the sum of distributed cents always equals `totalCents` exactly.
 */
function distributeByWeights(totalCents, weights) {
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (totalWeight <= 0) {
    throw new ApiError(400, 'Total split weights must be greater than zero');
  }

  const exactShares = weights.map((w, index) => {
    const raw = (totalCents * w) / totalWeight;
    const floorVal = Math.floor(raw);
    return {
      index,
      floorVal,
      remainder: raw - floorVal,
    };
  });

  let remaining = totalCents - exactShares.reduce((sum, item) => sum + item.floorVal, 0);
  const byRemainder = [...exactShares].sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return a.index - b.index;
  });

  for (let i = 0; i < remaining; i += 1) {
    byRemainder[i].floorVal += 1;
  }

  exactShares.sort((a, b) => a.index - b.index);
  return exactShares.map((item) => item.floorVal);
}

/**
 * Compute validated integer-cent splits for an expense.
 */
export function computeSplits({ amountCents, splitMethod, splitsInput, groupMemberIds }) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new ApiError(400, 'Expense amount must be greater than zero');
  }

  const memberSet = new Set(groupMemberIds.map((id) => String(id)));

  if (!Array.isArray(splitsInput) || splitsInput.length === 0) {
    throw new ApiError(400, 'At least one participant is required');
  }

  const seen = new Set();
  for (const item of splitsInput) {
    const memberId = String(item.member || item.user || '');
    if (!memberId || !memberSet.has(memberId)) {
      throw new ApiError(400, `Participant ${memberId || '(missing)'} is not a member of this group`);
    }
    if (seen.has(memberId)) {
      throw new ApiError(400, 'Duplicate participants are not allowed in splits');
    }
    seen.add(memberId);
  }

  if (splitMethod === 'equal') {
    const count = splitsInput.length;
    const base = Math.floor(amountCents / count);
    const remainder = amountCents % count;

    return splitsInput.map((item, idx) => ({
      member: new mongoose.Types.ObjectId(String(item.member || item.user)),
      amountCents: base + (idx < remainder ? 1 : 0),
    }));
  }

  if (splitMethod === 'exact') {
    const normalized = splitsInput.map((item) => {
      const cents =
        item.amountCents !== undefined
          ? Number(item.amountCents)
          : toCents(item.amount, 'split amount');
      if (!Number.isInteger(cents) || cents < 0) {
        throw new ApiError(400, 'Exact split amounts must be non-negative');
      }
      return {
        member: new mongoose.Types.ObjectId(String(item.member || item.user)),
        amountCents: cents,
      };
    });

    const sumCents = normalized.reduce((sum, s) => sum + s.amountCents, 0);
    if (sumCents !== amountCents) {
      throw new ApiError(
        400,
        `Exact splits total (${toAmount(sumCents)}) must equal expense total (${toAmount(amountCents)})`
      );
    }
    return normalized;
  }

  if (splitMethod === 'percentage') {
    const percentages = splitsInput.map((item) => {
      const pct = Number(item.percentage);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        throw new ApiError(400, 'Percentages must be between 0 and 100');
      }
      return pct;
    });

    const totalPct = percentages.reduce((sum, p) => sum + p, 0);
    if (Math.abs(totalPct - 100) > 0.01) {
      throw new ApiError(400, `Percentages must add up to 100% (currently ${totalPct.toFixed(2)}%)`);
    }

    const allocated = distributeByWeights(amountCents, percentages);
    return splitsInput.map((item, idx) => ({
      member: new mongoose.Types.ObjectId(String(item.member || item.user)),
      amountCents: allocated[idx],
      percentage: Number(percentages[idx].toFixed(2)),
    }));
  }

  if (splitMethod === 'shares') {
    const shares = splitsInput.map((item) => {
      const val = Number(item.shares);
      if (!Number.isFinite(val) || val < 0) {
        throw new ApiError(400, 'Shares must be non-negative numbers');
      }
      return val;
    });

    const totalShares = shares.reduce((sum, s) => sum + s, 0);
    if (totalShares <= 0) {
      throw new ApiError(400, 'Total shares must be greater than zero');
    }

    const allocated = distributeByWeights(amountCents, shares);
    return splitsInput.map((item, idx) => ({
      member: new mongoose.Types.ObjectId(String(item.member || item.user)),
      amountCents: allocated[idx],
      shares: shares[idx],
    }));
  }

  throw new ApiError(400, `Unsupported split method: ${splitMethod}`);
}

/**
 * Greedy minimum-cash-flow debt simplification.
 * Positive balance = creditor (owed money). Negative balance = debtor (owes money).
 */
export function simplifyDebts(balanceMap) {
  const creditors = [];
  const debtors = [];

  for (const [userId, cents] of Object.entries(balanceMap)) {
    if (cents > 0) {
      creditors.push({ userId, amountCents: cents });
    } else if (cents < 0) {
      debtors.push({ userId, amountCents: Math.abs(cents) });
    }
  }

  creditors.sort((a, b) => b.amountCents - a.amountCents);
  debtors.sort((a, b) => b.amountCents - a.amountCents);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferCents = Math.min(debtor.amountCents, creditor.amountCents);

    if (transferCents > 0) {
      transfers.push({
        from: debtor.userId,
        to: creditor.userId,
        amountCents: transferCents,
        amount: toAmount(transferCents),
      });
    }

    debtor.amountCents -= transferCents;
    creditor.amountCents -= transferCents;

    if (debtor.amountCents === 0) i += 1;
    if (creditor.amountCents === 0) j += 1;
  }

  return transfers;
}

/**
 * Compute full group summary: member balances, suggested settlements,
 * category breakdown, monthly trends, and settlement totals. Uses Redis cache.
 */
export async function getGroupSummary(groupDoc, { bypassCache = false } = {}) {
  const groupId = String(groupDoc._id);
  const cacheKey = `group:${groupId}:summary`;

  if (!bypassCache) {
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return { data: cached, cacheHit: true };
    }
  }

  const groupObjectId = new mongoose.Types.ObjectId(groupId);

  const [expenseAgg, settlementAgg, categoryAgg, monthlyAgg] = await Promise.all([
    Expense.aggregate([
      { $match: { group: groupObjectId } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalSpentCents: { $sum: '$amountCents' },
                expenseCount: { $sum: 1 },
              },
            },
          ],
          paidByUser: [
            {
              $group: {
                _id: '$paidBy',
                totalPaidCents: { $sum: '$amountCents' },
                paidCount: { $sum: 1 },
              },
            },
          ],
          owedByUser: [
            { $unwind: '$splits' },
            {
              $group: {
                _id: '$splits.member',
                totalShareCents: { $sum: '$splits.amountCents' },
              },
            },
          ],
        },
      },
    ]),
    Settlement.aggregate([
      { $match: { group: groupObjectId, status: { $in: ['completed', 'pending'] } } },
      {
        $group: {
          _id: { status: '$status', from: '$from', to: '$to' },
          totalCents: { $sum: '$amountCents' },
          count: { $sum: 1 },
        },
      },
    ]),
    Expense.aggregate([
      { $match: { group: groupObjectId } },
      {
        $group: {
          _id: '$category',
          totalCents: { $sum: '$amountCents' },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalCents: -1 } },
    ]),
    Expense.aggregate([
      { $match: { group: groupObjectId } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          totalCents: { $sum: '$amountCents' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const facet = expenseAgg[0] || { totals: [], paidByUser: [], owedByUser: [] };
  const totalSpentCents = facet.totals[0]?.totalSpentCents || 0;
  const expenseCount = facet.totals[0]?.expenseCount || 0;

  const memberMap = new Map();

  const ensureMember = (userObjOrId, role = 'member') => {
    const idStr = String(userObjOrId?._id || userObjOrId);
    if (!memberMap.has(idStr)) {
      memberMap.set(idStr, {
        userId: idStr,
        user: typeof userObjOrId === 'object' && userObjOrId?.name
          ? {
              _id: idStr,
              name: userObjOrId.name,
              email: userObjOrId.email,
              avatarColor: userObjOrId.avatarColor,
              status: userObjOrId.status,
            }
          : { _id: idStr, name: 'Former Member', email: '', avatarColor: '#64748B' },
        role,
        totalPaidCents: 0,
        totalShareCents: 0,
        settlementsPaidCents: 0,
        settlementsReceivedCents: 0,
        pendingOutgoingCents: 0,
        pendingIncomingCents: 0,
        netBalanceCents: 0,
        paidCount: 0,
      });
    }
    return memberMap.get(idStr);
  };

  for (const m of groupDoc.members) {
    ensureMember(m.user, m.role);
  }

  for (const row of facet.paidByUser) {
    const entry = ensureMember(row._id);
    entry.totalPaidCents = row.totalPaidCents;
    entry.paidCount = row.paidCount;
  }

  for (const row of facet.owedByUser) {
    const entry = ensureMember(row._id);
    entry.totalShareCents = row.totalShareCents;
  }

  let completedSettlementsCents = 0;
  let pendingSettlementsCents = 0;
  let pendingSettlementsCount = 0;
  let completedSettlementsCount = 0;

  for (const row of settlementAgg) {
    const { status, from, to } = row._id;
    const fromEntry = ensureMember(from);
    const toEntry = ensureMember(to);

    if (status === 'completed') {
      fromEntry.settlementsPaidCents += row.totalCents;
      toEntry.settlementsReceivedCents += row.totalCents;
      completedSettlementsCents += row.totalCents;
      completedSettlementsCount += row.count;
    } else if (status === 'pending') {
      fromEntry.pendingOutgoingCents += row.totalCents;
      toEntry.pendingIncomingCents += row.totalCents;
      pendingSettlementsCents += row.totalCents;
      pendingSettlementsCount += row.count;
    }
  }

  const netBalanceMap = {};
  const memberBalances = [];

  for (const entry of memberMap.values()) {
    entry.netBalanceCents =
      entry.totalPaidCents -
      entry.totalShareCents +
      entry.settlementsPaidCents -
      entry.settlementsReceivedCents;

    netBalanceMap[entry.userId] = entry.netBalanceCents;
    memberBalances.push({
      ...entry,
      totalPaid: toAmount(entry.totalPaidCents),
      totalShare: toAmount(entry.totalShareCents),
      settlementsPaid: toAmount(entry.settlementsPaidCents),
      settlementsReceived: toAmount(entry.settlementsReceivedCents),
      pendingOutgoing: toAmount(entry.pendingOutgoingCents),
      pendingIncoming: toAmount(entry.pendingIncomingCents),
      netBalance: toAmount(entry.netBalanceCents),
    });
  }

  const rawTransfers = simplifyDebts(netBalanceMap);
  const userLookup = new Map(memberBalances.map((m) => [m.userId, m.user]));

  const suggestedSettlements = rawTransfers.map((t) => ({
    ...t,
    fromUser: userLookup.get(t.from) || { _id: t.from, name: 'Member' },
    toUser: userLookup.get(t.to) || { _id: t.to, name: 'Member' },
  }));

  const categoryBreakdown = categoryAgg.map((cat) => ({
    category: cat._id || 'Other',
    totalCents: cat.totalCents,
    total: toAmount(cat.totalCents),
    count: cat.count,
    percentage: totalSpentCents > 0 ? Number(((cat.totalCents / totalSpentCents) * 100).toFixed(1)) : 0,
  }));

  const monthlyTrend = monthlyAgg.map((m) => ({
    month: m._id,
    totalCents: m.totalCents,
    total: toAmount(m.totalCents),
    count: m.count,
  }));

  const summary = {
    groupId,
    currency: groupDoc.currency,
    totalSpentCents,
    totalSpent: toAmount(totalSpentCents),
    expenseCount,
    completedSettlementsCents,
    completedSettlements: toAmount(completedSettlementsCents),
    completedSettlementsCount,
    pendingSettlementsCents,
    pendingSettlements: toAmount(pendingSettlementsCents),
    pendingSettlementsCount,
    outstandingDebtCents: suggestedSettlements.reduce((s, t) => s + t.amountCents, 0),
    outstandingDebt: toAmount(suggestedSettlements.reduce((s, t) => s + t.amountCents, 0)),
    memberBalances,
    suggestedSettlements,
    categoryBreakdown,
    monthlyTrend,
  };

  await cacheService.set(cacheKey, summary, 120);
  return { data: summary, cacheHit: false };
}
