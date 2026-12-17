const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { pool } = require('../config/database');
const CartModel = require('../models/CartModel');
const { authenticate, authorize } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');

router.use(authenticate, authorize('customer'));

router.get('/', async (req, res) => {
  try {
    const [groups] = await pool.execute(
      `SELECT g.*, hm.member_role
       FROM household_groups g
       JOIN household_members hm ON hm.group_id = g.group_id
       WHERE hm.user_id = ?
       ORDER BY g.created_at DESC`,
      [req.user.user_id]
    );

    for (const g of groups) {
      const [members] = await pool.execute(
        `SELECT hm.member_id, hm.member_role, u.user_id, u.name, u.email
         FROM household_members hm
         JOIN users u ON u.user_id = hm.user_id
         WHERE hm.group_id = ?`,
        [g.group_id]
      );
      const [lists] = await pool.execute('SELECT * FROM household_lists WHERE group_id = ? ORDER BY created_at DESC', [g.group_id]);
      for (const l of lists) {
        const [items] = await pool.execute(
          `SELECT li.*, p.name AS product_name, p.unit, p.image_url, s.store_name, u.name AS assigned_name
           FROM household_list_items li
           JOIN products p ON p.product_id = li.product_id
           LEFT JOIN stores s ON s.store_id = li.store_id
           LEFT JOIN users u ON u.user_id = li.assigned_to
           WHERE li.list_id = ?
           ORDER BY li.list_item_id DESC`,
          [l.list_id]
        );
        l.items = items;
      }
      g.members = members;
      g.lists = lists;
    }

    const [[spendRow]] = await pool.execute(
      `SELECT COALESCE(SUM(grand_total), 0) AS monthly_spend
       FROM orders
       WHERE customer_id = ? AND order_status != 'cancelled'
         AND MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())`,
      [req.user.user_id]
    );

    return successResponse(res, { groups, monthly_spend: Number(spendRow.monthly_spend || 0) }, 'Household planner retrieved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/groups', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { name, monthly_budget = 5000 } = req.body;
    if (!name?.trim()) return errorResponse(res, 'Household group name is required', 400);
    const inviteCode = `FAM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    await conn.beginTransaction();
    const [ins] = await conn.execute(
      'INSERT INTO household_groups (name, owner_user_id, monthly_budget, invite_code) VALUES (?, ?, ?, ?)',
      [name.trim(), req.user.user_id, Number(monthly_budget) || 5000, inviteCode]
    );
    const groupId = ins.insertId;
    await conn.execute("INSERT INTO household_members (group_id, user_id, member_role) VALUES (?, ?, 'owner')", [
      groupId,
      req.user.user_id,
    ]);
    await conn.execute(
      "INSERT INTO household_lists (group_id, name, recurrence, reminder_day) VALUES (?, 'Weekly Groceries', 'weekly', 'Sunday')",
      [groupId]
    );
    await conn.commit();
    return successResponse(res, { group_id: groupId, invite_code: inviteCode }, 'Household group created', 201);
  } catch (err) {
    await conn.rollback();
    return errorResponse(res, err.message, 500);
  } finally {
    conn.release();
  }
});

router.post('/join', async (req, res) => {
  try {
    const code = String(req.body.invite_code || '').trim().toUpperCase();
    if (!code) return errorResponse(res, 'invite_code is required', 400);
    const [[group]] = await pool.query('SELECT * FROM household_groups WHERE invite_code = ? LIMIT 1', [code]);
    if (!group) return errorResponse(res, 'Invalid household invite code', 404);
    await pool.execute("INSERT IGNORE INTO household_members (group_id, user_id, member_role) VALUES (?, ?, 'member')", [
      group.group_id,
      req.user.user_id,
    ]);
    return successResponse(res, { group_id: group.group_id, name: group.name }, 'Joined household group');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/lists/:listId/items', async (req, res) => {
  try {
    const { product_id, store_id, quantity = 1, assigned_to, notes } = req.body;
    if (!product_id) return errorResponse(res, 'product_id is required', 400);
    const [[allowed]] = await pool.query(
      `SELECT l.list_id FROM household_lists l
       JOIN household_members hm ON hm.group_id = l.group_id
       WHERE l.list_id = ? AND hm.user_id = ? LIMIT 1`,
      [req.params.listId, req.user.user_id]
    );
    if (!allowed) return errorResponse(res, 'Unauthorized access to household list', 403);

    const [ins] = await pool.execute(
      `INSERT INTO household_list_items (list_id, product_id, store_id, quantity, assigned_to, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.params.listId, product_id, store_id || null, Math.max(1, parseInt(quantity, 10)), assigned_to || null, notes || null]
    );
    return successResponse(res, { list_item_id: ins.insertId }, 'Item added to household list', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.patch('/items/:itemId', async (req, res) => {
  try {
    const [[allowed]] = await pool.query(
      `SELECT li.list_item_id FROM household_list_items li
       JOIN household_lists l ON l.list_id = li.list_id
       JOIN household_members hm ON hm.group_id = l.group_id
       WHERE li.list_item_id = ? AND hm.user_id = ? LIMIT 1`,
      [req.params.itemId, req.user.user_id]
    );
    if (!allowed) return errorResponse(res, 'Unauthorized', 403);
    const { quantity, is_checked } = req.body;
    await pool.execute(
      'UPDATE household_list_items SET quantity = COALESCE(?, quantity), is_checked = COALESCE(?, is_checked) WHERE list_item_id = ?',
      [quantity ?? null, is_checked !== undefined ? (is_checked ? 1 : 0) : null, req.params.itemId]
    );
    return successResponse(res, null, 'Household item updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.delete('/items/:itemId', async (req, res) => {
  try {
    const [[allowed]] = await pool.query(
      `SELECT li.list_item_id FROM household_list_items li
       JOIN household_lists l ON l.list_id = li.list_id
       JOIN household_members hm ON hm.group_id = l.group_id
       WHERE li.list_item_id = ? AND hm.user_id = ? LIMIT 1`,
      [req.params.itemId, req.user.user_id]
    );
    if (!allowed) return errorResponse(res, 'Unauthorized', 403);
    await pool.execute('DELETE FROM household_list_items WHERE list_item_id = ?', [req.params.itemId]);
    return successResponse(res, null, 'Item removed');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.post('/lists/:listId/to-cart', async (req, res) => {
  try {
    const [items] = await pool.execute(
      `SELECT li.product_id, li.quantity,
              (SELECT si.inventory_id FROM store_inventory si
               JOIN stores s ON s.store_id = si.store_id
               WHERE si.product_id = li.product_id AND si.is_listed = 1 AND si.quantity_available > 0 AND s.approval_status = 'approved'
               ORDER BY si.price ASC LIMIT 1) AS inventory_id
       FROM household_list_items li
       JOIN household_lists l ON l.list_id = li.list_id
       JOIN household_members hm ON hm.group_id = l.group_id
       WHERE li.list_id = ? AND hm.user_id = ?`,
      [req.params.listId, req.user.user_id]
    );
    let added = 0;
    for (const it of items) {
      if (it.inventory_id) {
        try {
          await CartModel.addItem(req.user.user_id, it.inventory_id, it.quantity);
          added++;
        } catch {
          /* skip single-store cart conflict cleanly */
        }
      }
    }
    return successResponse(res, { added }, `Added ${added} item(s) to cart`);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
