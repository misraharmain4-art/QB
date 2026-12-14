const express = require('express');
const router = express.Router();
const passport = require('passport');
const authController = require('../controllers/authController');
const AuthService = require('../services/AuthService');
const { authenticate } = require('../middleware/auth');

const isGoogleConfigured = () => {
  const id = process.env.GOOGLE_CLIENT_ID || '';
  const secret = process.env.GOOGLE_CLIENT_SECRET || '';
  return Boolean(id && secret && !id.startsWith('YOUR_') && !secret.startsWith('YOUR_'));
};

const frontendUrl = () => (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim();

// Public routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh', authController.refreshToken);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

// Google OAuth routes
router.get('/google', (req, res, next) => {
  if (!isGoogleConfigured()) {
    const msg = encodeURIComponent(
      'Google OAuth is not configured yet. Please add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in backend/.env or sign in with email.'
    );
    return res.redirect(`${frontendUrl()}/auth/callback?error=${msg}`);
  }
  const role = ['customer', 'shopkeeper', 'delivery_partner'].includes(req.query.role)
    ? req.query.role
    : 'customer';
  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    state: role,
    session: false,
  })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  if (!isGoogleConfigured()) {
    const msg = encodeURIComponent('Google OAuth is not configured.');
    return res.redirect(`${frontendUrl()}/auth/callback?error=${msg}`);
  }
  passport.authenticate('google', { session: false }, async (err, user, info) => {
    if (err || !user) {
      const msg = encodeURIComponent(info?.message || err?.message || 'Google authentication failed');
      return res.redirect(`${frontendUrl()}/auth/callback?error=${msg}`);
    }
    try {
      const tokens = await AuthService._issueTokens(user.user_id, user);
      return res.redirect(
        `${frontendUrl()}/auth/callback?token=${encodeURIComponent(tokens.access_token)}&role=${encodeURIComponent(user.role)}&name=${encodeURIComponent(user.name)}`
      );
    } catch (tokenErr) {
      const msg = encodeURIComponent(tokenErr.message || 'Failed to create session');
      return res.redirect(`${frontendUrl()}/auth/callback?error=${msg}`);
    }
  })(req, res, next);
});

// Protected routes
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.getProfile);
router.get('/profile', authenticate, authController.getProfile);
router.put('/profile', authenticate, authController.updateProfile);

module.exports = router;
