const express  = require('express');
const bcrypt = require('bcryptjs');
const db       = require('../db');
const router   = express.Router();

// ── Регистрация ──────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { login, password, full_name, phone, email } = req.body;

    // Валидация
    const errors = {};

    if (!login || !/^[a-zA-Z0-9]{6,}$/.test(login)) {
      errors.login = 'Логин: только латиница и цифры, минимум 6 символов';
    }

    if (!password || password.length < 8) {
      errors.password = 'Пароль должен содержать минимум 8 символов';
    }

    if (!full_name || full_name.trim().length < 5) {
      errors.full_name = 'Введите полное ФИО';
    }

    if (!phone || !/^[\+\d][\d\s\-\(\)]{8,18}$/.test(phone)) {
      errors.phone = 'Введите корректный номер телефона';
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Введите корректный e-mail';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(422).json({ errors });
    }

    // Проверка уникальности логина
    const existing = await db.query(
      'SELECT id FROM users WHERE login = $1',
      [login]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        errors: { login: 'Этот логин уже занят' }
      });
    }

    // Хеширование пароля
    const hashed = await bcrypt.hash(password, 10);

    // Сохранение пользователя
    const result = await db.query(
      `INSERT INTO users (login, password, full_name, phone, email)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, login, full_name, role`,
      [login, hashed, full_name.trim(), phone.trim(), email.trim()]
    );

    const user = result.rows[0];

    // Автологин после регистрации
    req.session.user = {
      id:        user.id,
      login:     user.login,
      full_name: user.full_name,
      role:      user.role,
    };

    res.status(201).json({
      message: 'Регистрация прошла успешно',
      user: {
        id:        user.id,
        login:     user.login,
        full_name: user.full_name,
        role:      user.role,
      }
    });

  } catch (err) {
    console.error('Ошибка регистрации:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// ── Вход ─────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { login, password } = req.body;

    if (!login || !password) {
      return res.status(422).json({
        errors: {
          login:    !login    ? 'Введите логин'  : undefined,
          password: !password ? 'Введите пароль' : undefined,
        }
      });
    }

    const result = await db.query(
      `SELECT id, login, password, full_name, role
       FROM users WHERE login = $1 LIMIT 1`,
      [login]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        error: 'Неверный логин или пароль'
      });
    }

    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({
        error: 'Неверный логин или пароль'
      });
    }

    req.session.user = {
      id:        user.id,
      login:     user.login,
      full_name: user.full_name,
      role:      user.role,
    };

    res.json({
      message: 'Вход выполнен',
      user: {
        id:        user.id,
        login:     user.login,
        full_name: user.full_name,
        role:      user.role,
      }
    });

  } catch (err) {
    console.error('Ошибка входа:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// ── Выход ────────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'Выход выполнен' });
  });
});

// ── Текущий пользователь ─────────────────────────────────
router.get('/me', (req, res) => {
  if (req.session?.user) {
    res.json({ user: req.session.user });
  } else {
    res.status(401).json({ error: 'Не авторизован' });
  }
});

module.exports = router;