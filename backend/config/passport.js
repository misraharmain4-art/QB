/**
 * QuickBasket – Passport.js Google OAuth 2.0 strategy
 */

const passport       = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { pool }       = require('./database');
const logger         = require('../utils/logger');

passport.use(
  new GoogleStrategy(
    {
      clientID:     process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL:  process.env.GOOGLE_CALLBACK_URL,
      passReqToCallback: true,
    },
    async (req, _accessToken, _refreshToken, profile, done) => {
      try {
        const email     = profile.emails?.[0]?.value;
        const googleId  = profile.id;
        const name      = profile.displayName;
        const avatarUrl = profile.photos?.[0]?.value;

        // Role passed via state parameter (set in auth controller)
        // Admin role is never accepted here.
        const rawRole = req.query.state || 'customer';
        const role    = ['customer', 'shopkeeper', 'delivery_partner'].includes(rawRole)
          ? rawRole
          : 'customer';

        if (!email) return done(new Error('No email from Google profile'));

        const [rows] = await pool.execute(
          'SELECT * FROM users WHERE email = ? OR google_id = ? LIMIT 1',
          [email, googleId]
        );

        let user = rows[0];

        if (!user) {
          // New user via Google – create account
          const [result] = await pool.execute(
            `INSERT INTO users (name, email, role, auth_provider, google_id, avatar_url, email_verified, status)
             VALUES (?, ?, ?, 'google', ?, ?, 1, 'active')`,
            [name, email, role, googleId, avatarUrl]
          );
          const [newRows] = await pool.execute('SELECT * FROM users WHERE user_id = ?', [result.insertId]);
          user = newRows[0];

          // Create role profile if profile tables exist
          const profileTables = {
            customer: 'customer_profiles',
            shopkeeper: 'shopkeeper_profiles',
            delivery_partner: 'delivery_partner_profiles',
          };
          const table = profileTables[role];
          if (table) {
            try {
              await pool.execute(`INSERT IGNORE INTO ${table} (user_id) VALUES (?)`, [user.user_id]);
            } catch (profileErr) {
              if (profileErr.code !== 'ER_NO_SUCH_TABLE') throw profileErr;
            }
          }
        } else {
          // Existing user – update google_id and avatar if missing
          if (!user.google_id || !user.avatar_url) {
            await pool.execute(
              'UPDATE users SET google_id = COALESCE(google_id, ?), avatar_url = COALESCE(avatar_url, ?) WHERE user_id = ?',
              [googleId, avatarUrl, user.user_id]
            );
          }
        }

        if (user.status !== 'active') {
          return done(null, false, { message: 'Account suspended or deleted.' });
        }

        return done(null, user);
      } catch (err) {
        logger.error('Google OAuth error', err);
        return done(err);
      }
    }
  )
);

module.exports = passport;
