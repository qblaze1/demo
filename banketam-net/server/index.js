require('dotenv').config();

const express = require('express');
const session = require('express-session');
const path    = require('path');
const bcrypt = require('bcryptjs');
const db      = require('./db');

const authRoutes     = require('./routes/auth');
const bookingRoutes  = require('./routes/bookings');
const reviewRoutes   = require('./routes/reviews');
const adminRoutes    = require('./routes/admin');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret:            process.env.SESSION_SECRET,
  resave:            false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge:   1000 * 60 * 60 * 24, // 24 часа
  }
}));

app.use(express.static(path.join(__dirname, '../public')));

// ── API маршруты ──────────────────────────────────────────
app.use('/api/auth',     authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/reviews',  reviewRoutes);
app.use('/api/admin',    adminRoutes);

// ── SPA fallback ──────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ── Инициализация администратора ──────────────────────────
async function seedAdmin() {
  try {
    // Удали старого админа с неправильным хешем
    await db.query("DELETE FROM users WHERE login = 'Admin26'");

    // Создай заново с правильным хешем
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('Demo20', 10);

    await db.query(
      `INSERT INTO users (login, password, full_name, phone, email, role)
       VALUES ('Admin26', $1, 'Администратор', '+7(000)000-00-00',
               'admin@banketam.net', 'admin')`,
      [hash]
    );
    console.log('✅ Администратор Admin26 создан с паролем Demo20');

  } catch (err) {
    console.error('Ошибка создания администратора:', err.message);
  }
}
// ── Запуск сервера ────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`🚀 Сервер запущен: http://localhost:${PORT}`);
  await seedAdmin();
});