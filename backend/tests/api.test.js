import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { cacheService } from '../src/services/cacheService.js';

process.env.NODE_ENV = 'test';

let mongod;
let app;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  app = createApp();
});

test.after(async () => {
  await disconnectDB();
  if (mongod) {
    await mongod.stop();
  }
});

test('End-to-end MERN workflow: auth, groups, members, split methods, edit/delete, settlements, filters', async () => {
  cacheService.clearMemory();

  // 1. Register two users
  const regAlice = await request(app).post('/api/auth/register').send({
    name: 'Alice Admin',
    email: 'alice@test.dev',
    password: 'Password123!',
  });
  assert.equal(regAlice.status, 201);
  const aliceToken = regAlice.body.data.token;
  const aliceId = regAlice.body.data.user._id;

  const regBob = await request(app).post('/api/auth/register').send({
    name: 'Bob Member',
    email: 'bob@test.dev',
    password: 'Password123!',
  });
  assert.equal(regBob.status, 201);
  const bobToken = regBob.body.data.token;
  const bobId = regBob.body.data.user._id;

  // 2. Create group with Bob and an invited user Charlie
  const groupRes = await request(app)
    .post('/api/groups')
    .set('Authorization', `Bearer ${aliceToken}`)
    .send({
      name: 'Road Trip',
      category: 'Trip',
      currency: 'USD',
      members: [
        { userId: bobId, role: 'member' },
        { email: 'charlie@test.dev', name: 'Charlie Guest', role: 'member' },
      ],
    });
  assert.equal(groupRes.status, 201);
  const group = groupRes.body.data.group;
  const charlieId = group.members.find((m) => m.user.email === 'charlie@test.dev').user._id;

  // 3. RBAC check: Bob (non-admin) cannot update group metadata
  const forbiddenPatch = await request(app)
    .patch(`/api/groups/${group._id}`)
    .set('Authorization', `Bearer ${bobToken}`)
    .send({ name: 'Hacked Name' });
  assert.equal(forbiddenPatch.status, 403);

  // 4. Add equal expense: Alice pays $90 split 3 ways ($30 each)
  const exp1Res = await request(app)
    .post(`/api/groups/${group._id}/expenses`)
    .set('Authorization', `Bearer ${aliceToken}`)
    .send({
      title: 'Rental Car',
      category: 'Travel',
      amount: 90,
      paidBy: aliceId,
      splitMethod: 'equal',
      splits: [{ member: aliceId }, { member: bobId }, { member: charlieId }],
    });
  assert.equal(exp1Res.status, 201);
  const exp1 = exp1Res.body.data.expense;

  // Verify balances: Alice +60, Bob -30, Charlie -30
  let aliceBal = exp1Res.body.data.summary.memberBalances.find((m) => m.userId === aliceId);
  let bobBal = exp1Res.body.data.summary.memberBalances.find((m) => m.userId === bobId);
  assert.equal(aliceBal.netBalanceCents, 6000);
  assert.equal(bobBal.netBalanceCents, -3000);

  // 5. Add percentage expense: Bob pays $100 (Alice 50%, Bob 30%, Charlie 20%)
  const exp2Res = await request(app)
    .post(`/api/groups/${group._id}/expenses`)
    .set('Authorization', `Bearer ${bobToken}`)
    .send({
      title: 'Hotel Night',
      category: 'Accommodation',
      amount: 100,
      paidBy: bobId,
      splitMethod: 'percentage',
      splits: [
        { member: aliceId, percentage: 50 },
        { member: bobId, percentage: 30 },
        { member: charlieId, percentage: 20 },
      ],
    });
  assert.equal(exp2Res.status, 201);

  // Balances now:
  // Alice: +60 - 50 = +10 (1000)
  // Bob: -30 + 100 - 30 = +40 (4000)
  // Charlie: -30 - 20 = -50 (-5000)
  aliceBal = exp2Res.body.data.summary.memberBalances.find((m) => m.userId === aliceId);
  bobBal = exp2Res.body.data.summary.memberBalances.find((m) => m.userId === bobId);
  let charlieBal = exp2Res.body.data.summary.memberBalances.find((m) => m.userId === charlieId);
  assert.equal(aliceBal.netBalanceCents, 1000);
  assert.equal(bobBal.netBalanceCents, 4000);
  assert.equal(charlieBal.netBalanceCents, -5000);

  // 6. Cannot remove Charlie while Charlie has -50 balance
  const removeFail = await request(app)
    .delete(`/api/groups/${group._id}/members/${charlieId}`)
    .set('Authorization', `Bearer ${aliceToken}`);
  assert.equal(removeFail.status, 400);

  // 7. Edit exp1 from $90 to $120 -> Alice +20 more, Bob -10, Charlie -10
  const editExp1 = await request(app)
    .put(`/api/groups/${group._id}/expenses/${exp1._id}`)
    .set('Authorization', `Bearer ${aliceToken}`)
    .send({
      title: 'Rental Car + Fuel',
      category: 'Travel',
      amount: 120,
      paidBy: aliceId,
      splitMethod: 'equal',
      splits: [{ member: aliceId }, { member: bobId }, { member: charlieId }],
    });
  assert.equal(editExp1.status, 200);
  // Alice: 120 - 40 - 50 = +30 (3000)
  // Bob: -40 + 100 - 30 = +30 (3000)
  // Charlie: -40 - 20 = -60 (-6000)
  aliceBal = editExp1.body.data.summary.memberBalances.find((m) => m.userId === aliceId);
  assert.equal(aliceBal.netBalanceCents, 3000);

  // 8. Record pending settlement from Charlie to Alice ($30), verify pending doesn't reduce balance until completed
  const pendingSettle = await request(app)
    .post(`/api/groups/${group._id}/settlements`)
    .set('Authorization', `Bearer ${aliceToken}`)
    .send({
      from: charlieId,
      to: aliceId,
      amount: 30,
      status: 'pending',
      paymentMethod: 'Bank Transfer',
    });
  assert.equal(pendingSettle.status, 201);
  assert.equal(pendingSettle.body.data.summary.pendingSettlementsCount, 1);
  aliceBal = pendingSettle.body.data.summary.memberBalances.find((m) => m.userId === aliceId);
  assert.equal(aliceBal.netBalanceCents, 3000);

  // 9. Confirm pending settlement -> completed, Alice balance becomes 0!
  const settlementId = pendingSettle.body.data.settlement._id;
  const confirmSettle = await request(app)
    .patch(`/api/groups/${group._id}/settlements/${settlementId}`)
    .set('Authorization', `Bearer ${aliceToken}`)
    .send({ status: 'completed' });
  assert.equal(confirmSettle.status, 200);
  aliceBal = confirmSettle.body.data.summary.memberBalances.find((m) => m.userId === aliceId);
  assert.equal(aliceBal.netBalanceCents, 0);

  // 10. Search, filter, and cache check
  const searchRes = await request(app)
    .get(`/api/groups/${group._id}/expenses?search=Fuel&category=Travel&page=1&limit=10`)
    .set('Authorization', `Bearer ${aliceToken}`);
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.data.expenses.length, 1);
  assert.equal(searchRes.body.data.pagination.total, 1);

  const detail1 = await request(app)
    .get(`/api/groups/${group._id}`)
    .set('Authorization', `Bearer ${aliceToken}`);
  assert.equal(detail1.status, 200);
  const detail2 = await request(app)
    .get(`/api/groups/${group._id}`)
    .set('Authorization', `Bearer ${aliceToken}`);
  assert.equal(detail2.headers['x-cache'], 'HIT');

  // 11. Delete exp2 and confirm balance recalculates properly
  const delExp2 = await request(app)
    .delete(`/api/groups/${group._id}/expenses/${exp2Res.body.data.expense._id}`)
    .set('Authorization', `Bearer ${bobToken}`);
  assert.equal(delExp2.status, 200);
  // Remaining: exp1 ($120 paid by Alice, $40 each) + completed settlement ($30 Charlie -> Alice)
  // Alice: 120 - 40 - 30 = +50 (5000)
  // Bob: -40 (-4000)
  // Charlie: -40 + 30 = -10 (-1000)
  aliceBal = delExp2.body.data.summary.memberBalances.find((m) => m.userId === aliceId);
  bobBal = delExp2.body.data.summary.memberBalances.find((m) => m.userId === bobId);
  charlieBal = delExp2.body.data.summary.memberBalances.find((m) => m.userId === charlieId);
  assert.equal(aliceBal.netBalanceCents, 5000);
  assert.equal(bobBal.netBalanceCents, -4000);
  assert.equal(charlieBal.netBalanceCents, -1000);

  // 12. Dashboard summary works
  const dashRes = await request(app)
    .get('/api/dashboard')
    .set('Authorization', `Bearer ${aliceToken}`);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.data.overview.groupCount, 1);
  assert.equal(dashRes.body.data.overview.totalOwedToMe, 50);
});

test('Demo login seeds realistic multi-group data and cross-group settlements endpoint works', async () => {
  cacheService.clearMemory();

  const demoRes = await request(app).post('/api/auth/demo-login').send();
  assert.equal(demoRes.status, 200);
  assert.equal(demoRes.body.data.user.email, 'alex@splitledger.dev');
  const token = demoRes.body.data.token;

  const dashRes = await request(app)
    .get('/api/dashboard')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.data.overview.groupCount, 2);
  assert.equal(dashRes.body.data.overview.expenseCount, 6);

  const mySettleRes = await request(app)
    .get('/api/settlements/my')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(mySettleRes.status, 200);
  assert.ok(mySettleRes.body.data.settlements.length >= 2);
  assert.ok(mySettleRes.body.data.suggestedSettlements.length >= 1);
});
