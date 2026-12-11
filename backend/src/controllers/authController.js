import { User, pickAvatarColor } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { seedDemoDataForUser } from '../services/seedService.js';

export async function register(req, res, next) {
  try {
    const { name, email, password, defaultCurrency } = req.body;

    let user = await User.findOne({ email }).select('+password');
    if (user && user.status === 'active') {
      throw new ApiError(409, 'An account with this email already exists');
    }

    if (user && user.status === 'invited') {
      user.name = name;
      user.password = password;
      user.status = 'active';
      user.defaultCurrency = defaultCurrency || user.defaultCurrency;
      await user.save();
    } else {
      user = await User.create({
        name,
        email,
        password,
        defaultCurrency: defaultCurrency || 'USD',
        avatarColor: pickAvatarColor(email),
        status: 'active',
      });
    }

    const token = signToken(user._id);
    res.status(201).json({
      success: true,
      data: {
        token,
        user: user.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');

    if (!user || user.status !== 'active') {
      throw new ApiError(401, 'Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const token = signToken(user._id);
    res.json({
      success: true,
      data: {
        token,
        user: user.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function demoLogin(_req, res, next) {
  try {
    const demoUser = await seedDemoDataForUser();
    const token = signToken(demoUser._id);
    res.json({
      success: true,
      data: {
        token,
        user: demoUser.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  res.json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

export async function searchUsers(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.json({ success: true, data: { users: [] } });
    }

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const users = await User.find({
      $or: [{ name: regex }, { email: regex }],
    })
      .select('name email avatarColor status defaultCurrency')
      .limit(10)
      .lean();

    return res.json({ success: true, data: { users } });
  } catch (err) {
    return next(err);
  }
}
