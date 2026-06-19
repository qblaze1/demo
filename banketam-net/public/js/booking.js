document.addEventListener('DOMContentLoaded', async () => {
  const user = await getMe();
  if (!user) { window.location.href = '/login.html'; return; }
  if (user.role === 'admin') { window.location.href = '/admin.html'; return; }

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await api.post('/api/auth/logout');
    window.location.href = '/login.html';
  });

  await loadVenues();

  const form      = document.getElementById('bookingForm');
  const alertBox  = document.getElementById('alertBox');
  const submitBtn = document.getElementById('submitBtn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';

    document.querySelectorAll('.field-error').forEach(el => el.remove());
    document.querySelectorAll('.is-error').forEach(el => el.classList.remove('is-error'));

    const body = {
      venue_id:       Number(form.venue_id.value),
      banquet_date:   form.banquet_date.value,
      banquet_time:   form.banquet_time.value,
      payment_method: form.payment_method.value,
    };

    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ Отправка...';

    const { ok, status, data } = await api.post('/api/bookings', body);

    submitBtn.disabled = false;
    submitBtn.textContent = '📨 Отправить заявку';

    if (ok) {
      alertBox.innerHTML = `
        <div class="alert alert-success slide-down">
          ✅ Заявка №${data.booking.id} успешно создана! Ожидайте подтверждения.
          <br><br>
          <a href="/cabinet.html" class="btn btn-primary btn-sm">Мои заявки</a>
        </div>`;
      form.reset();
      document.querySelectorAll('.venue-aside-card').forEach(c => c.classList.remove('active'));
    } else if (status === 422) {
      showErrors(data.errors || {});
      alertBox.innerHTML = `<div class="alert alert-danger slide-down">❌ Проверьте введённые данные</div>`;
    } else if (status === 401) {
      window.location.href = '/login.html';
    } else {
      alertBox.innerHTML = `<div class="alert alert-danger slide-down">❌ Ошибка сервера</div>`;
    }
  });
});

async function loadVenues() {
  const selectEl = document.getElementById('venue_id');
  const asideEl  = document.getElementById('venuesAside');
  const icons    = ['🚪', '🍽️', '☀️', '🏠'];

  const { ok, data } = await api.get('/api/bookings/venues');
  if (!ok) return;

  const venues = data.venues;

  venues.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = `${v.name} (до ${v.capacity} чел., ${Number(v.price_per_hour).toLocaleString('ru-RU')} ₽/час)`;
    selectEl.appendChild(opt);
  });

  asideEl.innerHTML = venues.map((v, i) => `
    <div class="venue-aside-card" data-id="${v.id}">
      <h4>${icons[i % icons.length]} ${escHtml(v.name)}</h4>
      <p>${escHtml(v.description)}</p>
      <ul>
        <li>👥 До ${v.capacity} гостей</li>
        <li>₽ ${Number(v.price_per_hour).toLocaleString('ru-RU')} ₽/час</li>
      </ul>
    </div>
  `).join('');

  asideEl.querySelectorAll('.venue-aside-card').forEach(card => {
    card.addEventListener('click', function () {
      const id = this.dataset.id;
      selectEl.value = id;
      asideEl.querySelectorAll('.venue-aside-card').forEach(c => c.classList.remove('active'));
      this.classList.add('active');
      selectEl.classList.add('is-valid');
      document.querySelectorAll('.field-error').forEach(el => el.remove());
      if (window.innerWidth < 900) {
        selectEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  selectEl.addEventListener('change', function () {
    asideEl.querySelectorAll('.venue-aside-card').forEach(c => {
      c.classList.toggle('active', c.dataset.id == this.value);
    });
  });

  const timeSelect = document.getElementById('banquet_time');
  if (timeSelect) {
    for (let h = 8; h <= 22; h++) {
      ['00', '30'].forEach(m => {
        const opt = document.createElement('option');
        opt.value = `${String(h).padStart(2,'0')}:${m}`;
        opt.textContent = opt.value;
        timeSelect.appendChild(opt);
      });
    }
  }

  const urlVenue = new URLSearchParams(window.location.search).get('venue');
  if (urlVenue) {
    selectEl.value = urlVenue;
    selectEl.dispatchEvent(new Event('change'));
  }
}

function escHtml(s) {
  return String(s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}