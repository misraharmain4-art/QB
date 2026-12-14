const BaseModel = require('./BaseModel');

class UserModel extends BaseModel {

  static async findById(userId) {
    const rows = await this.query(
      'SELECT user_id, name, email, role, auth_provider, google_id, status, email_verified, avatar_url, created_at FROM users WHERE user_id = ?',
      [userId]
    );
    return rows[0] || null;
  }

  static async findByEmail(email) {
    const rows = await this.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
    return rows[0] || null;
  }

  static async create({ name, email, passwordHash, role, authProvider = 'email', googleId = null, avatarUrl = null }) {
    const result = await this.execute(
      `INSERT INTO users (name, email, password_hash, role, auth_provider, google_id, avatar_url, email_verified, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [name, email, passwordHash, role, authProvider, googleId, avatarUrl,
       authProvider === 'google' ? 1 : 0]
    );
    return result.insertId;
  }

  static async updateProfile(userId, { name, avatarUrl }) {
    await this.execute(
      'UPDATE users SET name = COALESCE(?, name), avatar_url = COALESCE(?, avatar_url), updated_at = NOW() WHERE user_id = ?',
      [name, avatarUrl, userId]
    );
  }

  static async updateStatus(userId, status) {
    await this.execute('UPDATE users SET status = ? WHERE user_id = ?', [status, userId]);
  }

  static async updatePassword(userId, passwordHash) {
    await this.execute('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE user_id = ?', [passwordHash, userId]);
  }

  static async list({ q, role, status, page = 1, limit = 20 } = {}) {
    const conditions = ['1=1'];
    const params     = [];
    if (q)      { conditions.push('(u.name LIKE ? OR u.email LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    if (role)   { conditions.push('u.role = ?');   params.push(role);   }
    if (status) { conditions.push('u.status = ?'); params.push(status); }
    const sql = `SELECT u.user_id, u.name, u.email, u.role, u.auth_provider, u.status, u.email_verified, u.avatar_url, u.created_at,
                        dp.approval_status AS dp_approval_status
                 FROM users u
                 LEFT JOIN delivery_partner_profiles dp ON dp.user_id = u.user_id
                 WHERE ${conditions.join(' AND ')} ORDER BY u.created_at DESC`;
    return this.paginate(sql, params, { page, limit });
  }
}

module.exports = UserModel;
