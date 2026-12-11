import { User, pickAvatarColor } from '../models/User.js';
import { Group } from '../models/Group.js';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { computeSplits } from './balanceService.js';
import { cacheService } from './cacheService.js';

/**
 * Idempotent demo dataset seeder so evaluators can test the entire platform
 * immediately with rich multi-group, multi-split-method, and pending settlement data.
 */
export async function seedDemoDataForUser() {
  let alex = await User.findOne({ email: 'alex@splitledger.dev' }).select('+password');
  if (alex) {
    return alex;
  }

  const demoAccounts = [
    { name: 'Alex Morgan', email: 'alex@splitledger.dev', password: 'Password123!' },
    { name: 'Priya Nair', email: 'priya@splitledger.dev', password: 'Password123!' },
    { name: 'Marcus Chen', email: 'marcus@splitledger.dev', password: 'Password123!' },
    { name: 'Elena Rostova', email: 'elena@splitledger.dev', password: 'Password123!' },
  ];

  const users = [];
  for (const acc of demoAccounts) {
    let existing = await User.findOne({ email: acc.email });
    if (!existing) {
      existing = await User.create({
        ...acc,
        status: 'active',
        avatarColor: pickAvatarColor(acc.email),
      });
    }
    users.push(existing);
  }

  [alex] = users;
  const [priya, marcus, elena] = [users[1], users[2], users[3]];

  const tripGroup = await Group.create({
    name: 'Kyoto Autumn Escape',
    description: 'Flights, ryokan stays, rail passes, and group dining in Kyoto & Osaka.',
    category: 'Trip',
    currency: 'USD',
    createdBy: alex._id,
    members: [
      { user: alex._id, role: 'admin' },
      { user: priya._id, role: 'member' },
      { user: marcus._id, role: 'member' },
      { user: elena._id, role: 'member' },
    ],
  });

  const aptGroup = await Group.create({
    name: 'Oakwood Loft 4B',
    description: 'Monthly rent, fiber internet, groceries, and shared utilities.',
    category: 'Home',
    currency: 'USD',
    createdBy: alex._id,
    members: [
      { user: alex._id, role: 'admin' },
      { user: priya._id, role: 'admin' },
      { user: marcus._id, role: 'member' },
    ],
  });

  const tripIds = tripGroup.members.map((m) => String(m.user));
  const aptIds = aptGroup.members.map((m) => String(m.user));

  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

  await Expense.create([
    {
      group: tripGroup._id,
      title: 'Boutique Ryokan Stay (3 Nights)',
      notes: 'Includes breakfast for all 4 guests',
      category: 'Accommodation',
      amountCents: 96000,
      currency: 'USD',
      date: daysAgo(18),
      paidBy: alex._id,
      splitMethod: 'equal',
      splits: computeSplits({
        amountCents: 96000,
        splitMethod: 'equal',
        splitsInput: tripIds.map((id) => ({ member: id })),
        groupMemberIds: tripIds,
      }),
      createdBy: alex._id,
    },
    {
      group: tripGroup._id,
      title: 'Shinkansen Bullet Train Tickets',
      notes: 'Reserved seats Tokyo <-> Kyoto',
      category: 'Travel',
      amountCents: 52000,
      currency: 'USD',
      date: daysAgo(14),
      paidBy: priya._id,
      splitMethod: 'equal',
      splits: computeSplits({
        amountCents: 52000,
        splitMethod: 'equal',
        splitsInput: tripIds.map((id) => ({ member: id })),
        groupMemberIds: tripIds,
      }),
      createdBy: priya._id,
    },
    {
      group: tripGroup._id,
      title: 'Kaiseki Tasting Dinner',
      notes: 'Marcus and Elena ordered sake pairing',
      category: 'Food & Dining',
      amountCents: 34000,
      currency: 'USD',
      date: daysAgo(10),
      paidBy: marcus._id,
      splitMethod: 'exact',
      splits: computeSplits({
        amountCents: 34000,
        splitMethod: 'exact',
        splitsInput: [
          { member: alex._id, amountCents: 7000 },
          { member: priya._id, amountCents: 7000 },
          { member: marcus._id, amountCents: 10000 },
          { member: elena._id, amountCents: 10000 },
        ],
        groupMemberIds: tripIds,
      }),
      createdBy: marcus._id,
    },
    {
      group: tripGroup._id,
      title: 'Arashiyama Bamboo & Temple Passes',
      notes: 'Weighted by student/adult ticket tiers',
      category: 'Entertainment',
      amountCents: 12000,
      currency: 'USD',
      date: daysAgo(5),
      paidBy: alex._id,
      splitMethod: 'shares',
      splits: computeSplits({
        amountCents: 12000,
        splitMethod: 'shares',
        splitsInput: [
          { member: alex._id, shares: 2 },
          { member: priya._id, shares: 2 },
          { member: marcus._id, shares: 1 },
          { member: elena._id, shares: 1 },
        ],
        groupMemberIds: tripIds,
      }),
      createdBy: alex._id,
    },
    {
      group: aptGroup._id,
      title: 'November Fiber Internet & Electric',
      notes: 'Master bedroom pays 40%, others 30% each',
      category: 'Utilities',
      amountCents: 21000,
      currency: 'USD',
      date: daysAgo(8),
      paidBy: priya._id,
      splitMethod: 'percentage',
      splits: computeSplits({
        amountCents: 21000,
        splitMethod: 'percentage',
        splitsInput: [
          { member: alex._id, percentage: 40 },
          { member: priya._id, percentage: 30 },
          { member: marcus._id, percentage: 30 },
        ],
        groupMemberIds: aptIds,
      }),
      createdBy: priya._id,
    },
    {
      group: aptGroup._id,
      title: 'Whole Foods Weekly Groceries',
      notes: 'Shared pantry & produce',
      category: 'Groceries',
      amountCents: 16500,
      currency: 'USD',
      date: daysAgo(2),
      paidBy: alex._id,
      splitMethod: 'equal',
      splits: computeSplits({
        amountCents: 16500,
        splitMethod: 'equal',
        splitsInput: aptIds.map((id) => ({ member: id })),
        groupMemberIds: aptIds,
      }),
      createdBy: alex._id,
    },
  ]);

  await Settlement.create([
    {
      group: tripGroup._id,
      from: elena._id,
      to: alex._id,
      amountCents: 15000,
      currency: 'USD',
      status: 'completed',
      paymentMethod: 'Bank Transfer',
      notes: 'Partial ryokan reimbursement',
      settledAt: daysAgo(4),
      createdBy: elena._id,
      confirmedBy: alex._id,
    },
    {
      group: tripGroup._id,
      from: marcus._id,
      to: alex._id,
      amountCents: 12000,
      currency: 'USD',
      status: 'pending',
      paymentMethod: 'PayPal',
      notes: 'Sent via PayPal — awaiting confirmation',
      createdBy: marcus._id,
    },
    {
      group: aptGroup._id,
      from: marcus._id,
      to: priya._id,
      amountCents: 6300,
      currency: 'USD',
      status: 'pending',
      paymentMethod: 'UPI',
      notes: 'November utilities share',
      createdBy: marcus._id,
    },
  ]);

  await cacheService.invalidateGroup(tripGroup._id, tripIds);
  await cacheService.invalidateGroup(aptGroup._id, aptIds);

  return alex;
}
