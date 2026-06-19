document.addEventListener('DOMContentLoaded', async () => {
  const user = await getMe();
  if (!user) { window.location.href = '/login.html'; return; }
  if (user.role === 'admin') { window.location.href = '/admin.html'; return; }

  document.getElementById('userName').textContent  = user.full_name;
  document.getElementById('userLogin').textContent = '@' + user.login;

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await api.post('/api/auth/logout');
    window.location.href = '/login.html';
  });

  await loadBookings();
});

async function loadBookings() {
  const listEl  = document.getElementById('bookingsList');
  const totalEl = document.getElementById('totalCount');
  const doneEl  = document.getElementById('doneCount');

  listEl.innerHTML = `<div class="loader-wrap"><div class="loader"></div></div>`;

  const { ok, data } = await api.get('/api/bookings/my');

  if (!ok) {
    listEl.innerHTML = `<div class="alert alert-danger">Не удалось загрузить заявки</div>`;
    return;
  }

  const bookings = data.bookings;
  totalEl.textContent = bookings.length;
  doneEl.textContent  = bookings.filter(b => b.status === 'completed').length;

  if (bookings.length === 0) {
    listEl.innerHTML = `
      <div class="empty fade-in">
        <div style="font-size:3rem;opacity:.3;margin-bottom:16px">📭</div>
        <h3>Заявок пока нет</h3>
        <p>Оформите первую заявку на бронирование</p>
        <a href="/booking.html" class="btn btn-primary" style="margin-top:16px">
          Создать заявку
        </a>
      </div>`;
    return;
  }

  listEl.innerHTML = bookings.map(b => renderBooking(b)).join('');

  listEl.querySelectorAll('.toggle-review-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      const id   = this.dataset.id;
      const form = document.getElementById(`review-form-${id}`);
      const isHidden = form.style.display !== 'block';
      form.style.display = isHidden ? 'block' : 'none';
      this.textContent = isHidden ? '❌ Отмена' : '⭐ Оставить отзыв';
    });
  });

  listEl.querySelectorAll('.review-form').forEach(form => {
    form.addEventListener('submit', submitReview);
  });
}

const STATUS_LABELS = {
  new:       { text: 'Новая',           cls: 'badge-info' },
  appointed: { text: 'Банкет назначен', cls: 'badge-warning' },
  completed: { text: 'Банкет завершен', cls: 'badge-success' },
};

const PAY_LABELS = {
  cash:     'Наличные',
  card:     'Банковская карта',
  transfer: 'Безналичный перевод',
};

function formatDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('ru-RU');
}

function renderStars(rating) {
  return Array.from({ length: 5 }, (_, i) =>
    `<span class="${i < rating ? 'star-on' : 'star-off'}">⭐</span>`
  ).join('');
}

function renderBooking(b) {
  const st = STATUS_LABELS[b.status] || STATUS_LABELS.new;
  const canReview = ['appointed', 'completed'].includes(b.status) && !b.review_id;

  let reviewHtml = '';

  if (b.review_id) {
    reviewHtml = `
      <div class="review-exist fade-in">
        <div class="stars-row">${renderStars(b.rating)}</div>
        <p class="review-text">${escapeHtml(b.comment)}</p>
        <span class="review-date">${formatDate(b.review_date)}</span>
      </div>`;
  } else if (canReview) {
    reviewHtml = `
      <div>
        <button class="btn btn-outline btn-sm toggle-review-btn" data-id="${b.id}">
          ⭐ Оставить отзыв
        </button>
        <div id="review-form-${b.id}" class="review-form-wrap">
          <form class="review-form" data-id="${b.id}">
            <div class="star-pick" id="stars-${b.id}">
              ${[5,4,3,2,1].map(n => `
                <input type="radio" id="s${b.id}_${n}" name="rating_${b.id}" value="${n}">
                <label for="s${b.id}_${n}">⭐</label>
              `).join('')}
            </div>
            <div class="form-group">
              <textarea name="comment" class="form-control" rows="3"
                        placeholder="Напишите ваш отзыв..." required></textarea>
            </div>
            <div style="display:flex;gap:10px">
              <button type="submit" class="btn btn-primary btn-sm">📨 Отправить</button>
            </div>
          </form>
        </div>
      </div>`;
  } else if (b.status === 'new') {
    reviewHtml = `
      <div class="review-pending">
        ⏳ Отзыв можно оставить после подтверждения заявки
      </div>`;
  }

  return `
    <div class="bk-card fade-in" id="bk-${b.id}">
      <div class="bk-head">
        <div class="bk-venue">
          <span>📍</span>
          <h3>${escapeHtml(b.venue_name)}</h3>
        </div>
        <span class="badge ${st.cls}">${st.text}</span>
      </div>
      <div class="bk-details">
        <div class="bk-detail">📅 ${formatDate(b.banquet_date)}</div>
        <div class="bk-detail">⏰ ${(b.banquet_time || '').slice(0, 5)}</div>
        <div class="bk-detail">💳 ${PAY_LABELS[b.payment_method] || b.payment_method}</div>
        <div class="bk-detail"># Заявка №${b.id}</div>
      </div>
      ${reviewHtml}
    </div>`;
}

async function submitReview(e) {
  e.preventDefault();
  const form      = e.target;
  const bookingId = form.dataset.id;
  const ratingInp = form.querySelector(`input[name="rating_${bookingId}"]:checked`);
  const comment   = form.querySelector('textarea[name="comment"]').value.trim();

  if (!ratingInp) { showToast('Выберите оценку', 'warning'); return; }
  if (!comment)   { showToast('Напишите текст отзыва', 'warning'); return; }

  const btn = form.querySelector('[type="submit"]');
  btn.disabled = true;
  btn.textContent = '⏳';

  const { ok, data } = await api.post('/api/reviews', {
    booking_id: Number(bookingId),
    rating:     Number(ratingInp.value),
    comment,
  });

  if (ok) {
    showToast('Отзыв успешно добавлен!', 'success');
    await loadBookings();
  } else {
    showToast(data.error || 'Ошибка при отправке отзыва', 'danger');
    btn.disabled = false;
    btn.textContent = '📨 Отправить';
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}