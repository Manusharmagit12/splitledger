import { Router } from 'express';
import {
  addMember,
  createGroup,
  deleteGroup,
  getGroupDetail,
  listGroups,
  removeMember,
  updateGroup,
  updateMemberRole,
} from '../controllers/groupController.js';
import {
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
} from '../controllers/expenseController.js';
import {
  createSettlement,
  deleteSettlement,
  listGroupSettlements,
  updateSettlement,
} from '../controllers/settlementController.js';
import { authenticate } from '../middleware/auth.js';
import { requireGroupMember } from '../middleware/groupAuth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import {
  addMemberSchema,
  createGroupSchema,
  createSettlementSchema,
  expenseQuerySchema,
  expenseSchema,
  updateGroupSchema,
  updateMemberRoleSchema,
  updateSettlementSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

// Group CRUD
router.get('/', listGroups);
router.post('/', validateBody(createGroupSchema), createGroup);
router.get('/:groupId', requireGroupMember(), getGroupDetail);
router.patch('/:groupId', requireGroupMember({ adminOnly: true }), validateBody(updateGroupSchema), updateGroup);
router.delete('/:groupId', requireGroupMember({ adminOnly: true }), deleteGroup);

// Group Members
router.post('/:groupId/members', requireGroupMember({ adminOnly: true }), validateBody(addMemberSchema), addMember);
router.patch(
  '/:groupId/members/:userId',
  requireGroupMember({ adminOnly: true }),
  validateBody(updateMemberRoleSchema),
  updateMemberRole
);
router.delete('/:groupId/members/:userId', requireGroupMember({ adminOnly: true }), removeMember);

// Group Expenses
router.get(
  '/:groupId/expenses',
  requireGroupMember(),
  validateQuery(expenseQuerySchema),
  listExpenses
);
router.post('/:groupId/expenses', requireGroupMember(), validateBody(expenseSchema), createExpense);
router.put(
  '/:groupId/expenses/:expenseId',
  requireGroupMember(),
  validateBody(expenseSchema),
  updateExpense
);
router.delete('/:groupId/expenses/:expenseId', requireGroupMember(), deleteExpense);

// Group Settlements
router.get('/:groupId/settlements', requireGroupMember(), listGroupSettlements);
router.post(
  '/:groupId/settlements',
  requireGroupMember(),
  validateBody(createSettlementSchema),
  createSettlement
);
router.patch(
  '/:groupId/settlements/:settlementId',
  requireGroupMember(),
  validateBody(updateSettlementSchema),
  updateSettlement
);
router.delete('/:groupId/settlements/:settlementId', requireGroupMember(), deleteSettlement);

export default router;
