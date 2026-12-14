const crypto = require('crypto');
const AuthService = require('../services/AuthService');
const UserModel = require('../models/UserModel');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

exports.register = async (req, res) => {
  try {
    const { email, password, name, full_name, role } = req.body;
    const userName = (name || full_name || '').trim();
    const userEmail = (email || '').trim().toLowerCase();

    // Validation
    if (!userEmail || !password || !userName) {
      return errorResponse(res, 'Name, email, and password are required', 400);
    }

    // Register user (AuthService checks admin restriction & duplicate email)
    const result = await AuthService.register({
      name: userName,
      email: userEmail,
      password,
      role: role || 'customer'
    });

    logger.info(`User registered: ${userEmail}`);
    return successResponse(res, result, 'Registration successful', 201);
  } catch (error) {
    logger.error('Registration error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const userEmail = (email || '').trim().toLowerCase();

    if (!userEmail || !password) {
      return errorResponse(res, 'Email and password are required', 400);
    }

    const result = await AuthService.login({ email: userEmail, password });
    
    logger.info(`User logged in: ${userEmail}`);
    return successResponse(res, result, 'Login successful');
  } catch (error) {
    logger.error('Login error:', error);
    return errorResponse(res, error.message, error.statusCode || 401);
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return errorResponse(res, 'Refresh token is required', 400);
    }

    const result = await AuthService.refreshToken(hashToken(refreshToken));
    return successResponse(res, result, 'Token refreshed');
  } catch (error) {
    logger.error('Token refresh error:', error);
    return errorResponse(res, error.message, error.statusCode || 401);
  }
};

exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    const userId = req.user.user_id;

    if (refreshToken) {
      await AuthService.logout(hashToken(refreshToken));
    }

    logger.info(`User logged out: ${userId}`);
    return successResponse(res, null, 'Logout successful');
  } catch (error) {
    logger.error('Logout error:', error);
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const user = await UserModel.findById(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Remove sensitive data
    delete user.password_hash;

    return successResponse(res, user, 'Profile retrieved');
  } catch (error) {
    logger.error('Get profile error:', error);
    return errorResponse(res, error.message, 500);
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { name, full_name, avatar_url, profile_image } = req.body;

    await UserModel.updateProfile(userId, {
      name: (name || full_name || null),
      avatarUrl: (avatar_url || profile_image || null),
    });
    
    const updatedUser = await UserModel.findById(userId);
    delete updatedUser.password_hash;

    logger.info(`Profile updated: ${userId}`);
    return successResponse(res, updatedUser, 'Profile updated');
  } catch (error) {
    logger.error('Update profile error:', error);
    return errorResponse(res, error.message, 500);
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return errorResponse(res, 'Email is required', 400);
    }

    await AuthService.forgotPassword(email.trim().toLowerCase());

    logger.info(`Password reset requested: ${email}`);
    return successResponse(res, null, 'If email exists, reset instructions will be sent');
  } catch (error) {
    logger.error('Forgot password error:', error);
    // Don't reveal if email exists
    return successResponse(res, null, 'If email exists, reset instructions will be sent');
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword, password } = req.body;
    const pw = newPassword || password;

    if (!token || !pw) {
      return errorResponse(res, 'Token and new password are required', 400);
    }

    await AuthService.resetPassword(token, pw);

    logger.info('Password reset successful');
    return successResponse(res, null, 'Password reset successful');
  } catch (error) {
    logger.error('Reset password error:', error);
    return errorResponse(res, error.message, error.statusCode || 400);
  }
};
