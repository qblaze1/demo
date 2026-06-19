const express = require('express');
const db      = require('../db');
const { requireAdmin } = require('../middleware/auth');
const router  = express.Router();

// ── Все заявки с фильтрами, сортировкой, пагинацией ──────
router.get('/bookings', requireAdmin, async (req, res) => {
  try {
    const {
      status, venue, search,
      sort  = 'created_at',
      order = 'DESC',
      page  = 1,
      per_page = 10,
    } = req.query;

    // Белый список
    const SORTS  = ['id','created_at','banquet_date','status','full_name'];
    const ORDERS = ['ASC','DESC'];
    const safeSort  = SORTS.includes(sort)   ? sort  : 'created_at';
    const safeOrder = ORDERS.includes(order.toUpperCase())
                      ? order.toUpperCase() : 'DESC';

    const conditions = [];
    const params     = [];
    let   pi         = 1;

    if (status && ['new','appointed','completed'].includes(status)) {
      conditions.push(`b.status = $${pi++}`);
      params.push(status);
    }

    if (venue && !isNaN(Number(venue))) {
      conditions.push(`b.venue_id = $${pi++}`);
      params.push(Number(venue));
    }

    if (search) {
      conditions.push(
        `(u.full_name ILIKE $${pi} OR u.login ILIKE $${pi} OR u.email ILIKE $${pi})`
      );
      params.push(`%${search}%`);
      pi++;
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    // Общее количество
    const countResult = await db.query(
      `SELECT COUNT(*) FROM bookings b
       JOIN users  u ON b.user_id  = u.id
       JOIN venues v ON b.venue_id = v.id
       ${where}`,
      params
    );
    const total    = parseInt(countResult.rows[0].count, 10);
    const perPage  = Math.min(Math.max(parseInt(per_page, 10) || 10, 1), 100);
    const offset   = (Math.max(parseInt(page, 10) || 1, 1) - 1) * perPage;

    // Данные
    const sortCol = safeSort === 'full_name' ? 'u.full_name' : `b.${safeSort}`;
    const dataResult = await db.query(
      `SELECT
         b.id, b.banquet_date, b.banquet_time, b.payment_method,
         b.status, b.created_at,
         u.full_name, u.login, u.phone, u.email,
         v.name AS venue_name
       FROM bookings b
       JOIN users  u ON b.user_id  = u.id
       JOIN venues v ON b.venue_id = v.id
       ${where}
       ORDER BY ${sortCol} ${safeOrder}
       LIMIT $${pi} OFFSET $${pi + 1}`,
      [...params, perPage, offset]
    );

    res.json({
      bookings:    dataResult.rows,
      total,
      page:        parseInt(page, 10) || 1,
      total_pages: Math.ceil(total / perPage),
      per_page:    perPage,
    });

  } catch (err) {
    console.error('Ошибка получения заявок (admin):', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// ── Изменить статус заявки ───────────────────────────────
router.patch('/bookings/:id/status', requireAdmin, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id, 10);
    const { status } = req.body;

    const allowed = ['new', 'appointed', 'completed'];
    if (!allowed.includes(status)) {
      return res.status(422).json({ error: 'Недопустимый статус' });
    }

    const result = await db.query(
      `UPDATE bookings SET status = $1
       WHERE id = $2
       RETURNING id, status`,
      [status, bookingId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Заявка не найдена' });
    }

    res.json({
      message: 'Статус обновлён',
      booking: result.rows[0]
    });

  } catch (err) {
    console.error('Ошибка обновления статуса:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// ── Статистика ────────────────────────────────────────────
router.get('/stats', requireAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         COUNT(*)                              AS total,
         COUNT(*) FILTER (WHERE status='new')       AS new_count,
         COUNT(*) FILTER (WHERE status='appointed') AS appointed_count,
         COUNT(*) FILTER (WHERE status='completed') AS completed_count
       FROM bookings`
    );
    res.json({ stats: result.rows[0] });
  } catch (err) {
    console.error('Ошибка статистики:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// ── Список помещений для фильтра ─────────────────────────
router.get('/venues', requireAdmin, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM venues ORDER BY id');
    res.json({ venues: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

module.exports = router;