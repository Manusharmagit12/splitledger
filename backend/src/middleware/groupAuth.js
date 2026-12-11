import mongoose from 'mongoose';
import { Group } from '../models/Group.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Loads the target group, verifies the authenticated user is a member,
 * and optionally enforces group role ('admin').
 */
export function requireGroupMember({ adminOnly = false } = {}) {
  return async (req, _res, next) => {
    try {
      const groupId = req.params.groupId || req.params.id;
      if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return next(new ApiError(400, 'Invalid group ID format'));
      }

      const group = await Group.findById(groupId).populate(
        'members.user',
        'name email avatarColor status defaultCurrency'
      );

      if (!group) {
        return next(new ApiError(404, 'Group not found'));
      }

      const userId = String(req.user._id);
      const membership = group.members.find(
        (m) => String(m.user?._id || m.user) === userId
      );

      if (!membership && req.user.role !== 'admin') {
        return next(new ApiError(403, 'You are not a member of this group'));
      }

      if (adminOnly && membership?.role !== 'admin' && req.user.role !== 'admin') {
        return next(new ApiError(403, 'Group admin permission required for this action'));
      }

      req.group = group;
      req.groupMembership = membership || { role: 'admin' };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
