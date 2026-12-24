const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { AppError } = require('../utils/apiResponse');

const SALT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function signup({ name, email, password }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!trimmedName) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Name is required.');
  }
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A valid email address is required.');
  }
  if (rawPassword.length < 6) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Password must be at least 6 characters long.'
    );
  }

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(rawPassword, SALT_ROUNDS);

  // Public signup MUST always create a "fan" regardless of any role sent in request body
  const user = await User.create({
    name: trimmedName,
    email: normalizedEmail,
    passwordHash,
    role: 'fan',
  });

  const token = signToken(user);
  return {
    token,
    user: user.toPublicJSON(),
  };
}

async function login({ email, password }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!normalizedEmail || !rawPassword) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Email and password are required.');
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const valid = await bcrypt.compare(rawPassword, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const token = signToken(user);
  return {
    token,
    user: user.toPublicJSON(),
  };
}

async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User account not found.');
  }
  return { user: user.toPublicJSON() };
}

async function updateProfile(userId, { name, email, currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User account not found.');
  }

  let changed = false;

  if (name !== undefined) {
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName || trimmedName.length > 80) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Name must be between 1 and 80 characters.'
      );
    }
    if (trimmedName !== user.name) {
      user.name = trimmedName;
      changed = true;
    }
  }

  const normalizedEmail =
    email !== undefined && typeof email === 'string'
      ? email.trim().toLowerCase()
      : undefined;
  const emailChanging =
    normalizedEmail !== undefined && normalizedEmail !== user.email;
  const passwordChanging =
    typeof newPassword === 'string' && newPassword.length > 0;

  // Require current password when changing sensitive credentials (email or password)
  if (emailChanging || passwordChanging) {
    if (typeof currentPassword !== 'string' || !currentPassword) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Current password is required to update email or password.'
      );
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
    }
  }

  if (emailChanging) {
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'A valid email address is required.');
    }
    const duplicate = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: user._id },
    }).lean();
    if (duplicate) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }
    user.email = normalizedEmail;
    changed = true;
  }

  if (passwordChanging) {
    if (newPassword.length < 6) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'New password must be at least 6 characters long.'
      );
    }
    user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    changed = true;
  }

  if (changed) {
    await user.save();
  }

  const token = signToken(user);
  return {
    token,
    user: user.toPublicJSON(),
  };
}

module.exports = { signup, login, signToken, getProfile, updateProfile };
