import { Group } from '../models/Group.js';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { toAmount } from '../utils/money.js';
import { getGroupSummary } from '../services/balanceService.js';
import { cacheService } from '../services/cacheService.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const userId = String(req.user._id);
    const cacheKey = `dashboard:user:${userId}`;
    const bypassCache = req.query.refresh === 'true';

    if (!bypassCache) {
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.json({ success: true, data: cached });
      }
    }

    const groups = await Group.find({
      'members.user': req.user._id,
      isArchived: false,
    })
      .populate('members.user', 'name email avatarColor status')
      .sort({ updatedAt: -1 })
      .lean();

    const groupIds = groups.map((g) => g._id);

    const [groupSummaries, recentExpenses, pendingSettlements] = await Promise.all([
      Promise.all(
        groups.map(async (g) => {
          const { data } = await getGroupSummary(g);
          return { group: g, summary: data };
        })
      ),
      Expense.find({ group: { $in: groupIds } })
        .populate('group', 'name currency category')
        .populate('paidBy', 'name email avatarColor')
        .sort({ date: -1, createdAt: -1 })
        .limit(8)
        .lean(),
      Settlement.find({
        group: { $in: groupIds },
        status: 'pending',
        $or: [{ from: req.user._id }, { to: req.user._id }],
      })
        .populate('group', 'name currency')
        .populate('from', 'name email avatarColor')
        .populate('to', 'name email avatarColor')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    let totalPaidCents = 0;
    let totalShareCents = 0;
    let totalOwedToMeCents = 0;
    let totalIOweCents = 0;
    let totalGroupSpendCents = 0;
    let totalExpenseCount = 0;

    const categoryMap = new Map();
    const monthlyMap = new Map();
    const groupCards = [];

    for (const { group, summary } of groupSummaries) {
      totalGroupSpendCents += summary.totalSpentCents;
      totalExpenseCount += summary.expenseCount;

      const myStat = summary.memberBalances.find((m) => String(m.userId) === userId);
      const myNet = myStat?.netBalanceCents || 0;

      if (myStat) {
        totalPaidCents += myStat.totalPaidCents;
        totalShareCents += myStat.totalShareCents;
      }

      if (myNet > 0) {
        totalOwedToMeCents += myNet;
      } else if (myNet < 0) {
        totalIOweCents += Math.abs(myNet);
      }

      for (const cat of summary.categoryBreakdown) {
        const existing = categoryMap.get(cat.category) || { category: cat.category, totalCents: 0, count: 0 };
        existing.totalCents += cat.totalCents;
        existing.count += cat.count;
        categoryMap.set(cat.category, existing);
      }

      for (const m of summary.monthlyTrend) {
        const existing = monthlyMap.get(m.month) || { month: m.month, totalCents: 0, count: 0 };
        existing.totalCents += m.totalCents;
        existing.count += m.count;
        monthlyMap.set(m.month, existing);
      }

      groupCards.push({
        _id: group._id,
        name: group.name,
        category: group.category,
        currency: group.currency,
        memberCount: group.members.length,
        totalSpent: summary.totalSpent,
        totalSpentCents: summary.totalSpentCents,
        expenseCount: summary.expenseCount,
        pendingSettlementsCount: summary.pendingSettlementsCount,
        myNetBalance: toAmount(myNet),
        myNetBalanceCents: myNet,
      });
    }

    const netBalanceCents = totalOwedToMeCents - totalIOweCents;

    const categoryBreakdown = Array.from(categoryMap.values())
      .sort((a, b) => b.totalCents - a.totalCents)
      .map((c) => ({
        ...c,
        total: toAmount(c.totalCents),
        percentage:
          totalGroupSpendCents > 0
            ? Number(((c.totalCents / totalGroupSpendCents) * 100).toFixed(1))
            : 0,
      }));

    const monthlyTrend = Array.from(monthlyMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-8)
      .map((m) => ({
        ...m,
        total: toAmount(m.totalCents),
      }));

    const payload = {
      overview: {
        groupCount: groups.length,
        expenseCount: totalExpenseCount,
        totalGroupSpend: toAmount(totalGroupSpendCents),
        totalPaid: toAmount(totalPaidCents),
        totalShare: toAmount(totalShareCents),
        totalOwedToMe: toAmount(totalOwedToMeCents),
        totalIOwe: toAmount(totalIOweCents),
        netBalance: toAmount(netBalanceCents),
        netBalanceCents,
        pendingSettlementsCount: pendingSettlements.length,
      },
      groups: groupCards,
      categoryBreakdown,
      monthlyTrend,
      recentExpenses: recentExpenses.map((e) => ({
        ...e,
        amount: toAmount(e.amountCents),
      })),
      pendingSettlements: pendingSettlements.map((s) => ({
        ...s,
        amount: toAmount(s.amountCents),
      })),
    };

    await cacheService.set(cacheKey, payload, 90);
    res.setHeader('X-Cache', 'MISS');
    return res.json({ success: true, data: payload });
  } catch (err) {
    return next(err);
  }
}
