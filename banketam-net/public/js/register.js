document.addEventListener('DOMContentLoaded', () => {
  const form      = document.getElementById('registerForm');
  const alertBox  = document.getElementById('alertBox');
  const submitBtn = document.getElementById('submitBtn');

  getMe().then(user => {
    if (user) {
      window.location.href = user.role === 'admin' ? '/admin.html' : '/cabinet.html';
    }
  });

  const loginInp = document.getElementById('login');
  loginInp?.addEventListener('input', function () {
    const ok = /^[a-zA-Z0-9]{6,}$/.test(this.value);
    this.classList.toggle('is-valid', ok && this.value.length > 0);
    this.classList.toggle('is-error', !ok && this.value.length > 0);
  });

  const pwd1 = document.getElementById('password');
  const pwd2 = document.getElementById('password2');
  const checkMatch = () => {
    if (!pwd2.value) return;
    const match = pwd1.value === pwd2.value;
    pwd2.classList.toggle('is-valid', match);
    pwd2.classList.toggle('is-error', !match);
  };
  pwd1?.addEventListener('input', checkMatch);
  pwd2?.addEventListener('input', checkMatch);

  const phoneInp = document.getElementById('phone');
  phoneInp?.addEventListener('input', function () {
    let d = this.value.replace(/\D/g, '');
    if (d.startsWith('8')) d = '7' + d.slice(1);
    d = d.slice(0, 11);
    let out = '';
    if (d.length > 0) out = '+7';
    if (d.length > 1) out += '(' + d.slice(1, 4);
    if (d.length >= 4) out += ')' + d.slice(4, 7);
    if (d.length >= 7) out += '-' + d.slice(7, 9);
    if (d.length >= 9) out += '-' + d.slice(9, 11);
    this.value = out;
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';

    document.querySelectorAll('.field-error').forEach(el => el.remove());
    document.querySelectorAll('.is-error').forEach(el => el.classList.remove('is-error'));

    const body = {
      login:     form.login.value,
      password:  form.password.value,
      full_name: form.full_name.value,
      phone:     form.phone.value,
      email:     form.email.value,
    };

    if (body.password !== form.password2.value) {
      showErrors({ password2: 'Пароли не совпадают' });
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ Регистрация...';

    const { ok, status, data } = await api.post('/api/auth/register', body);

    submitBtn.disabled = false;
    submitBtn.textContent = '➕ Зарегистрироваться';

    if (ok) {
      alertBox.innerHTML = `<div class="alert alert-success slide-down">✅ Регистрация прошла успешно! Перенаправление...</div>`;
      setTimeout(() => {
        window.location.href = data.user.role === 'admin' ? '/admin.html' : '/cabinet.html';
      }, 1500);
    } else if (status === 422 || status === 409) {
      showErrors(data.errors || {});
      alertBox.innerHTML = `<div class="alert alert-danger slide-down">❌ Проверьте введённые данные</div>`;
    } else {
      alertBox.innerHTML = `<div class="alert alert-danger slide-down">❌ Ошибка сервера</div>`;
    }
  });
});