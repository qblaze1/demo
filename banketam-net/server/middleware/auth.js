// Проверка авторизации
function requireLogin(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'Требуется авторизация' });
  }
  next();
}

// Проверка роли администратора
function requireAdmin(req, res, next) {
  if (!req.session?.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещён' });
  }
  next();
}

module.exports = { requireLogin, requireAdmin };