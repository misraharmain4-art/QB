/**
 * QuickBasket – LocalStorage helpers for auth persistence.
 * Keeps the token and user info in one key to simplify access.
 */

const KEY = 'qb_user';

export const getStoredUser  = ()       => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const storeUser      = (user)   => localStorage.setItem(KEY, JSON.stringify(user));
export const clearUser      = ()       => localStorage.removeItem(KEY);
