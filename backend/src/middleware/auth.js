import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return next(new ApiError(401, 'Authentication required. Please sign in.'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(new ApiError(401, 'Invalid or expired authentication token.'));
    }

    const user = await User.findById(decoded.sub).select('-password');
    if (!user) {
      return next(new ApiError(401, 'User account no longer exists.'));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}
