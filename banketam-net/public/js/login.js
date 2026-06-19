document.addEventListener('DOMContentLoaded', () => {
  const form      = document.getElementById('loginForm');
  const alertBox  = document.getElementById('alertBox');
  const submitBtn = document.getElementById('submitBtn');

  getMe().then(user => {
    if (user) {
      window.location.href = user.role === 'admin' ? '/admin.html' : '/cabinet.html';
    }
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';

    document.querySelectorAll('.field-error').forEach(el => el.remove());
    document.querySelectorAll('.is-error').forEach(el => el.classList.remove('is-error'));

    const login    = form.login.value.trim();
    const password = form.password.value;

    const errors = {};
    if (!login)    errors.login    = 'Введите логин';
    if (!password) errors.password = 'Введите пароль';

    if (Object.keys(errors).length) {
      showErrors(errors);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ Вход...';

    const { ok, status, data } = await api.post('/api/auth/login', { login, password });

    submitBtn.disabled = false;
    submitBtn.textContent = '🔑 Войти';

    if (ok) {
      alertBox.innerHTML = `<div class="alert alert-success slide-down">✅ Вход выполнен! Перенаправление...</div>`;
      setTimeout(() => {
        window.location.href = data.user.role === 'admin' ? '/admin.html' : '/cabinet.html';
      }, 1000);
    } else if (status === 401) {
      alertBox.innerHTML = `<div class="alert alert-danger slide-down anim-shake">❌ ${data.error}</div>`;
    } else if (status === 422) {
      showErrors(data.errors || {});
    } else {
      alertBox.innerHTML = `<div class="alert alert-danger slide-down">❌ Ошибка сервера</div>`;
    }
  });
});