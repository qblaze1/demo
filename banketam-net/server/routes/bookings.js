const express = require('express');
const db      = require('../db');
const { requireLogin } = require('../middleware/auth');
const router  = express.Router();

// ── Создать заявку ────────────────────────────────────────
router.post('/', requireLogin, async (req, res) => {
  try {
    const { venue_id, banquet_date, banquet_time, payment_method } = req.body;
    const userId = req.session.user.id;

    const errors = {};

    if (!venue_id) errors.venue_id = 'Выберите помещение';

    // Валидация даты (ДД.ММ.ГГГГ)
    if (!banquet_date) {
      errors.banquet_date = 'Укажите дату банкета';
    } else {
      const parts = banquet_date.split('.');
      if (parts.length !== 3) {
        errors.banquet_date = 'Формат даты: ДД.ММ.ГГГГ';
      } else {
        const [d, m, y] = parts.map(Number);
        const date = new Date(y, m - 1, d);
        if (
          date.getFullYear() !== y ||
          date.getMonth()    !== m - 1 ||
          date.getDate()     !== d
        ) {
          errors.banquet_date = 'Введите корректную дату';
        } else if (date < new Date(new Date().setHours(0, 0, 0, 0))) {
          errors.banquet_date = 'Дата не может быть в прошлом';
        }
      }
    }

    if (!banquet_time) errors.banquet_time = 'Укажите время начала';

    const allowedPayments = ['cash', 'card', 'transfer'];
    if (!payment_method || !allowedPayments.includes(payment_method)) {
      errors.payment_method = 'Выберите способ оплаты';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(422).json({ errors });
    }

    // Проверяем, что помещение существует
    const venueCheck = await db.query(
      'SELECT id FROM venues WHERE id = $1', [venue_id]
    );
    if (venueCheck.rows.length === 0) {
      return res.status(422).json({
        errors: { venue_id: 'Выбранное помещение не найдено' }
      });
    }

    // Конвертация ДД.ММ.ГГГГ → ГГГГ-ММ-ДД
    const [d, m, y] = banquet_date.split('.');
    const sqlDate = `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;

    const result = await db.query(
      `INSERT INTO bookings (user_id, venue_id, banquet_date, banquet_time, payment_method)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [userId, venue_id, sqlDate, banquet_time, payment_method]
    );

    res.status(201).json({
      message: 'Заявка успешно создана',
      booking: result.rows[0]
    });

  } catch (err) {
    console.error('Ошибка создания заявки:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// ── Мои заявки ────────────────────────────────────────────
router.get('/my', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;

    const result = await db.query(
      `SELECT
         b.id,
         b.banquet_date,
         b.banquet_time,
         b.payment_method,
         b.status,
         b.created_at,
         v.name  AS venue_name,
         r.id    AS review_id,
         r.rating,
         r.comment,
         r.created_at AS review_date
       FROM bookings b
       JOIN venues  v ON b.venue_id  = v.id
       LEFT JOIN reviews r ON b.id  = r.booking_id
       WHERE b.user_id = $1
       ORDER BY b.created_at DESC`,
      [userId]
    );

    res.json({ bookings: result.rows });

  } catch (err) {
    console.error('Ошибка получения заявок:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// ── Список помещений ─────────────────────────────────────
router.get('/venues', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM venues ORDER BY id');
    res.json({ venues: result.rows });
  } catch (err) {
    console.error('Ошибка получения помещений:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

module.exports = router;