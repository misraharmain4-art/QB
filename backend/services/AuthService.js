/**
 * AuthService – registration, login, token management, password reset.
 */

const bcrypt      = require('bcryptjs');
const crypto      = require('crypto');
const UserModel   = require('../models/UserModel');
const { pool }    = require('../config/database');
const { signAccessToken, signRefreshToken } = require('../utils/jwtHelper');
const EmailService = require('./EmailService');

const SALT_ROUNDS = 12;
const ADMIN_ROLE  = 'admin';

class AuthService {

  static async register({ name, email, password, role }) {
    if (role === ADMIN_ROLE) {
      throw Object.assign(new Error('Admin role cannot be self-registered'), { statusCode: 403 });
    }
    const existing = await UserModel.findByEmail(email);
    if (existing) throw Object.assign(new Error('Email already registered'), { statusCode: 409 });

    const hash   = await bcrypt.hash(password, SALT_ROUNDS);
    const userId = await UserModel.create({ name, email, passwordHash: hash, role });

    // Create role profile
    await this._createRoleProfile(userId, role);

    return this._issueTokens(userId);
  }

  static async login({ email, password }) {
    const user = await UserModel.findByEmail(email);
    if (!user || !user.password_hash) {
      throw Object.assign(new Error('Invalid email or password'), { statusCode: 401 });
    }
    if (user.status !== 'active') {
      throw Object.assign(new Error('Account suspended or deleted'), { statusCode: 403 });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw Object.assign(new Error('Invalid email or password'), { statusCode: 401 });

    return this._issueTokens(user.user_id, user);
  }

  static async refreshToken(tokenHash) {
    // Find valid, non-revoked refresh token
    const [rows] = await pool.execute(
      'SELECT * FROM refresh_tokens WHERE token_hash = ? AND is_revoked = 0 AND expires_at > NOW() LIMIT 1',
      [tokenHash]
    );
    if (!rows.length) throw Object.assign(new Error('Invalid or expired refresh token'), { statusCode: 401 });

    const existing = rows[0];
    // Rotate: revoke old, issue new
    await pool.execute('UPDATE refresh_tokens SET is_revoked = 1 WHERE token_id = ?', [existing.token_id]);
    return this._issueTokens(existing.user_id);
  }

  static async logout(refreshTokenHash) {
    if (!refreshTokenHash) return;
    await pool.execute('UPDATE refresh_tokens SET is_revoked = 1 WHERE token_hash = ?', [refreshTokenHash]);
  }

  static async forgotPassword(email) {
    const user = await UserModel.findByEmail(email);
    if (!user) return; // silent – do not leak whether email exists

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hash     = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expires  = new Date(Date.now() + 15 * 60 * 1000); // 15 min

    await pool.execute(
      'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [user.user_id, hash, expires]
    );

    await EmailService.sendPasswordResetEmail(user.email, rawToken);
  }

  static async resetPassword(rawToken, newPassword) {
    const hash  = crypto.createHash('sha256').update(rawToken).digest('hex');
    const [rows] = await pool.execute(
      'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND is_used = 0 AND expires_at > NOW() LIMIT 1',
      [hash]
    );
    if (!rows.length) throw Object.assign(new Error('Invalid or expired reset link'), { statusCode: 400 });

    const { token_id, user_id } = rows[0];
    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await UserModel.updatePassword(user_id, passwordHash);
    await pool.execute('UPDATE password_reset_tokens SET is_used = 1 WHERE token_id = ?', [token_id]);
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  static async _issueTokens(userId, userRow = null) {
    const user = userRow || await UserModel.findById(userId);
    const accessToken  = signAccessToken({ user_id: user.user_id, role: user.role, email: user.email });
    const refreshRaw   = crypto.randomBytes(40).toString('hex');
    const refreshHash  = crypto.createHash('sha256').update(refreshRaw).digest('hex');
    const expiresAt    = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await pool.execute(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [userId, refreshHash, expiresAt]
    );

    return {
      access_token:  accessToken,
      refresh_token: refreshRaw,
      user: {
        user_id:    user.user_id,
        name:       user.name,
        email:      user.email,
        role:       user.role,
        avatar_url: user.avatar_url,
      },
    };
  }

  static async _createRoleProfile(userId, role) {
    const profileTables = {
      customer: 'customer_profiles',
      shopkeeper: 'shopkeeper_profiles',
      delivery_partner: 'delivery_partner_profiles',
    };
    const table = profileTables[role];
    if (!table) return;
    try {
      await pool.execute(`INSERT IGNORE INTO ${table} (user_id) VALUES (?)`, [userId]);
    } catch (err) {
      // Simplified schema (database/create-tables.sql) stores roles directly on users without profile tables
      if (err.code !== 'ER_NO_SUCH_TABLE') throw err;
    }
  }
}

module.exports = AuthService;
