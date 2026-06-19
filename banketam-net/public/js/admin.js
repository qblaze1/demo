document.addEventListener('DOMContentLoaded', async () => {

  const STATUS_LABELS = {
    new:       { text: 'Новая',           cls: 'badge-info' },
    appointed: { text: 'Банкет назначен', cls: 'badge-warning' },
    completed: { text: 'Банкет завершен', cls: 'badge-success' },
  };

  const PAY = {
    cash:     'Наличные',
    card:     'Карта',
    transfer: 'Перевод',
  };

  const user = await getMe();
  if (!user || user.role !== 'admin') {
    window.location.href = '/login.html';
    return;
  }

  document.getElementById('adminName').textContent = user.full_name;

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await api.post('/api/auth/logout');
    window.location.href = '/login.html';
  });

  let state = {
    page: 1, status: '', venue: '',
    search: '', sort: 'created_at', order: 'DESC',
    total: 0, total_pages: 1,
  };

  await loadStats();
  await loadVenueFilter();

  const params = new URLSearchParams(window.location.search);
  state.status = params.get('status') || '';
  state.venue  = params.get('venue')  || '';
  state.search = params.get('search') || '';
  state.sort   = params.get('sort')   || 'created_at';
  state.order  = params.get('order')  || 'DESC';
  state.page   = parseInt(params.get('page') || '1', 10);

  syncFiltersUI();
  await loadBookings();

  document.getElementById('filterForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    state.status = document.getElementById('filterStatus').value;
    state.venue  = document.getElementById('filterVenue').value;
    state.search = document.getElementById('filterSearch').value.trim();
    state.page   = 1;
    await loadBookings();
  });

  document.getElementById('resetBtn')?.addEventListener('click', async () => {
    state = { ...state, status: '', venue: '', search: '', page: 1 };
    syncFiltersUI();
    await loadBookings();
  });

  document.querySelectorAll('[data-sort]').forEach(th => {
    th.style.cursor = 'pointer';
    th.addEventListener('click', async function () {
      const col = this.dataset.sort;
      if (state.sort === col) {
        state.order = state.order === 'ASC' ? 'DESC' : 'ASC';
      } else {
        state.sort  = col;
        state.order = 'DESC';
      }
      state.page = 1;
      updateSortIcons();
      await loadBookings();
    });
  });

  const overlay   = document.getElementById('statusOverlay');
  const closeBtn  = document.getElementById('closeModal');
  const cancelBtn = document.getElementById('cancelModal');
  const saveBtn   = document.getElementById('saveStatus');
  let activeBookingId = null;

  document.getElementById('bookingsList')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.change-status-btn');
    if (!btn) return;
    activeBookingId = btn.dataset.id;
    const currentStatus = btn.dataset.status;
    const name = btn.dataset.name;

    document.getElementById('modalInfo').textContent =
      `Заявка №${activeBookingId} — ${name}`;

    document.querySelectorAll('.status-opt').forEach(opt => {
      const radio = opt.querySelector('input[type=radio]');
      const sel   = radio.value === currentStatus;
      radio.checked = sel;
      opt.classList.toggle('selected', sel);
    });

    overlay.classList.add('show');
  });

  document.querySelectorAll('.status-opt').forEach(opt => {
    opt.addEventListener('click', function () {
      document.querySelectorAll('.status-opt').forEach(o => o.classList.remove('selected'));
      this.classList.add('selected');
      this.querySelector('input[type=radio]').checked = true;
    });
  });

  const closeModal = () => { overlay.classList.remove('show'); activeBookingId = null; };
  closeBtn?.addEventListener('click',  closeModal);
  cancelBtn?.addEventListener('click', closeModal);
  overlay?.addEventListener('click',   e => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  saveBtn?.addEventListener('click', async () => {
    if (!activeBookingId) return;
    const radio = document.querySelector('input[name="newStatus"]:checked');
    if (!radio) { showToast('Выберите статус', 'warning'); return; }

    saveBtn.disabled = true;
    saveBtn.textContent = '⏳';

    const { ok, data } = await api.patch(
      `/api/admin/bookings/${activeBookingId}/status`,
      { status: radio.value }
    );

    saveBtn.disabled = false;
    saveBtn.textContent = '💾 Сохранить';

    if (ok) {
      showToast('Статус успешно обновлён', 'success');
      closeModal();
      await loadBookings();
      await loadStats();
    } else {
      showToast(data.error || 'Ошибка при сохранении', 'danger');
    }
  });

  document.getElementById('pagination')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('.pg-btn');
    if (!btn || btn.disabled) return;
    const p = parseInt(btn.dataset.page, 10);
    if (!isNaN(p) && p !== state.page) {
      state.page = p;
      await loadBookings();
    }
  });

  async function loadStats() {
    const { ok, data } = await api.get('/api/admin/stats');
    if (!ok) return;
    const s = data.stats;
    document.getElementById('statTotal')?.setAttribute('data-val', s.total);
    document.getElementById('statNew')?.setAttribute('data-val', s.new_count);
    document.getElementById('statAppointed')?.setAttribute('data-val', s.appointed_count);
    document.getElementById('statCompleted')?.setAttribute('data-val', s.completed_count);
    document.querySelectorAll('[data-val]').forEach(el => {
      animateNumber(el, parseInt(el.dataset.val, 10));
    });
    const badge = document.getElementById('newBadge');
    if (badge) {
      badge.textContent  = s.new_count;
      badge.style.display = s.new_count > 0 ? 'inline' : 'none';
    }
  }

  async function loadVenueFilter() {
    const sel = document.getElementById('filterVenue');
    if (!sel) return;
    const { ok, data } = await api.get('/api/admin/venues');
    if (!ok) return;
    data.venues.forEach(v => {
      const o = document.createElement('option');
      o.value = v.id;
      o.textContent = v.name;
      sel.appendChild(o);
    });
  }

  async function loadBookings() {
    const tbody  = document.getElementById('bookingsList');
    const noData = document.getElementById('noData');
    if (!tbody) return;

    tbody.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="loader-wrap"><div class="loader"></div></div>
        </td>
      </tr>`;

    const qs = new URLSearchParams({
      page:  state.page,
      sort:  state.sort,
      order: state.order,
      ...(state.status && { status: state.status }),
      ...(state.venue  && { venue:  state.venue  }),
      ...(state.search && { search: state.search }),
    }).toString();

    const { ok, data } = await api.get(`/api/admin/bookings?${qs}`);

    if (!ok) {
      tbody.innerHTML = `
        <tr><td colspan="7">
          <div class="alert alert-danger">Ошибка загрузки данных</div>
        </td></tr>`;
      return;
    }

    state.total       = data.total;
    state.total_pages = data.total_pages;

    history.replaceState({}, '', `?${qs}`);

    const counter = document.getElementById('tableCounter');
    if (counter) counter.textContent = `(${data.total})`;

    if (data.bookings.length === 0) {
      tbody.innerHTML = '';
      if (noData) noData.style.display = 'block';
    } else {
      if (noData) noData.style.display = 'none';
      tbody.innerHTML = data.bookings.map(renderRow).join('');
    }

    renderPagination(data.page, data.total_pages);
    updateSortIcons();
  }

  function renderRow(b) {
    const st      = STATUS_LABELS[b.status] || STATUS_LABELS.new;
    const dateStr = new Date(b.banquet_date).toLocaleDateString('ru-RU');
    const timeStr = (b.banquet_time || '').slice(0, 5);

    return `
      <tr class="fade-in">
        <td><strong>#${b.id}</strong></td>
        <td>
          <div class="client-cell">
            <strong>${escHtml(b.full_name)}</strong>
            <span>@ ${escHtml(b.login)}</span>
            <span>📞 ${escHtml(b.phone)}</span>
            <span>📧 ${escHtml(b.email)}</span>
          </div>
        </td>
        <td>${escHtml(b.venue_name)}</td>
        <td>${dateStr}<br><small style="color:var(--gray)">${timeStr}</small></td>
        <td>${PAY[b.payment_method] || b.payment_method}</td>
        <td><span class="badge ${st.cls}">${st.text}</span></td>
        <td>
          <button class="btn btn-sm btn-primary change-status-btn"
                  data-id="${b.id}"
                  data-status="${b.status}"
                  data-name="${escHtml(b.full_name)}">
            ✏️ Статус
          </button>
        </td>
      </tr>`;
  }

  function renderPagination(page, total) {
    const el = document.getElementById('pagination');
    if (!el) return;
    if (total <= 1) { el.innerHTML = ''; return; }

    const pages = [];
    const start = Math.max(1, page - 2);
    const end   = Math.min(total, page + 2);
    if (start > 1) pages.push(1, '...');
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total) pages.push('...', total);

    el.innerHTML = `
      <button class="pg-btn" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>◀</button>
      ${pages.map(p =>
        p === '...'
          ? `<span style="padding:0 4px;color:var(--gray)">…</span>`
          : `<button class="pg-btn ${p === page ? 'active' : ''}" data-page="${p}">${p}</button>`
      ).join('')}
      <button class="pg-btn" data-page="${page + 1}" ${page === total ? 'disabled' : ''}>▶</button>
      <span class="pg-info">Стр. ${page} из ${total}</span>`;
  }

  function updateSortIcons() {
    document.querySelectorAll('[data-sort]').forEach(th => {
      const col = th.dataset.sort;
      const ico = th.querySelector('.sort-icon');
      if (!ico) return;
      if (col === state.sort) {
        ico.textContent = state.order === 'ASC' ? '⬆' : '⬇';
        ico.style.color = 'var(--primary)';
      } else {
        ico.textContent = '⬍';
        ico.style.color = 'var(--gray)';
      }
    });
  }

  function syncFiltersUI() {
    const statusSel = document.getElementById('filterStatus');
    const venueSel  = document.getElementById('filterVenue');
    const searchInp = document.getElementById('filterSearch');
    if (statusSel) statusSel.value = state.status;
    if (venueSel)  venueSel.value  = state.venue;
    if (searchInp) searchInp.value = state.search;
  }

  function animateNumber(el, target) {
    let current = 0;
    const step  = Math.ceil(target / 30);
    const id    = setInterval(() => {
      current = Math.min(current + step, target);
      el.textContent = current;
      if (current >= target) clearInterval(id);
    }, 30);
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

}); // конец DOMContentLoaded