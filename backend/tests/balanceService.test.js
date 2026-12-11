import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { computeSplits, simplifyDebts } from '../src/services/balanceService.js';

const uid = () => new mongoose.Types.ObjectId().toString();

test('computeSplits handles equal split with exact penny distribution', () => {
  const m1 = uid();
  const m2 = uid();
  const m3 = uid();

  const splits = computeSplits({
    amountCents: 10000, // $100.00 / 3 = $33.34, $33.33, $33.33
    splitMethod: 'equal',
    splitsInput: [{ member: m1 }, { member: m2 }, { member: m3 }],
    groupMemberIds: [m1, m2, m3],
  });

  assert.equal(splits.length, 3);
  assert.deepEqual(
    splits.map((s) => s.amountCents),
    [3334, 3333, 3333]
  );
  assert.equal(
    splits.reduce((sum, s) => sum + s.amountCents, 0),
    10000
  );
});

test('computeSplits handles exact split and rejects mismatched totals', () => {
  const m1 = uid();
  const m2 = uid();

  const valid = computeSplits({
    amountCents: 5500,
    splitMethod: 'exact',
    splitsInput: [
      { member: m1, amount: 20.5 },
      { member: m2, amount: 34.5 },
    ],
    groupMemberIds: [m1, m2],
  });
  assert.deepEqual(
    valid.map((s) => s.amountCents),
    [2050, 3450]
  );

  assert.throws(
    () =>
      computeSplits({
        amountCents: 5500,
        splitMethod: 'exact',
        splitsInput: [
          { member: m1, amount: 20 },
          { member: m2, amount: 30 },
        ],
        groupMemberIds: [m1, m2],
      }),
    /must equal expense total/i
  );
});

test('computeSplits handles percentage split and largest-remainder rounding', () => {
  const m1 = uid();
  const m2 = uid();
  const m3 = uid();

  const splits = computeSplits({
    amountCents: 1001, // $10.01
    splitMethod: 'percentage',
    splitsInput: [
      { member: m1, percentage: 50 },
      { member: m2, percentage: 25 },
      { member: m3, percentage: 25 },
    ],
    groupMemberIds: [m1, m2, m3],
  });

  const sum = splits.reduce((acc, s) => acc + s.amountCents, 0);
  assert.equal(sum, 1001);
  assert.equal(splits[0].amountCents, 501);
  assert.equal(splits[1].amountCents, 250);
  assert.equal(splits[2].amountCents, 250);
});

test('computeSplits handles shares split accurately', () => {
  const m1 = uid();
  const m2 = uid();

  const splits = computeSplits({
    amountCents: 9000,
    splitMethod: 'shares',
    splitsInput: [
      { member: m1, shares: 2 },
      { member: m2, shares: 1 },
    ],
    groupMemberIds: [m1, m2],
  });

  assert.deepEqual(
    splits.map((s) => s.amountCents),
    [6000, 3000]
  );
});

test('simplifyDebts minimizes number of transfers and zeros out net balances', () => {
  const alice = 'alice';
  const bob = 'bob';
  const charlie = 'charlie';
  const dana = 'dana';

  const transfers = simplifyDebts({
    [alice]: 6000,
    [bob]: 2000,
    [charlie]: -5000,
    [dana]: -3000,
  });

  assert.equal(transfers.length, 3);
  const netCheck = { [alice]: 6000, [bob]: 2000, [charlie]: -5000, [dana]: -3000 };
  for (const t of transfers) {
    netCheck[t.from] += t.amountCents;
    netCheck[t.to] -= t.amountCents;
  }
  for (const val of Object.values(netCheck)) {
    assert.equal(val, 0);
  }
});
