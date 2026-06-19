const express = require('express');
const db      = require('../db');
const { requireLogin } = require('../middleware/auth');
const router  = express.Router();

// ── Добавить отзыв ────────────────────────────────────────
router.post('/', requireLogin, async (req, res) => {
  try {
    const { booking_id, rating, comment } = req.body;
    const userId = req.session.user.id;

    const errors = {};

    if (!booking_id)               errors.booking_id = 'Не указана заявка';
    if (!rating || rating < 1 || rating > 5) errors.rating = 'Оценка от 1 до 5';
    if (!comment || !comment.trim()) errors.comment = 'Напишите отзыв';

    if (Object.keys(errors).length > 0) {
      return res.status(422).json({ errors });
    }

    // Проверка: заявка принадлежит пользователю и статус позволяет
    const bookingCheck = await db.query(
      `SELECT id FROM bookings
       WHERE id = $1 AND user_id = $2
         AND status IN ('appointed','completed')`,
      [booking_id, userId]
    );

    if (bookingCheck.rows.length === 0) {
      return res.status(403).json({
        error: 'Невозможно оставить отзыв для этой заявки'
      });
    }

    // Проверка: нет ли уже отзыва
    const reviewCheck = await db.query(
      'SELECT id FROM reviews WHERE booking_id = $1',
      [booking_id]
    );

    if (reviewCheck.rows.length > 0) {
      return res.status(409).json({
        error: 'Вы уже оставили отзыв для этой заявки'
      });
    }

    const result = await db.query(
      `INSERT INTO reviews (booking_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [booking_id, userId, rating, comment.trim()]
    );

    res.status(201).json({
      message: 'Отзыв добавлен',
      review: result.rows[0]
    });

  } catch (err) {
    console.error('Ошибка добавления отзыва:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

module.exports = router;