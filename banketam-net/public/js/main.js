'use strict';

const api = {
  async request(method, url, body = null) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
    };
    if (body) opts.body = JSON.stringify(body);
    const res  = await fetch(url, opts);
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  },
  get(url)         { return this.request('GET',   url); },
  post(url, body)  { return this.request('POST',  url, body); },
  patch(url, body) { return this.request('PATCH', url, body); },
};

async function getMe() {
  const { ok, data } = await api.get('/api/auth/me');
  return ok ? data.user : null;
}

function showToast(message, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icons = { success: '✅', danger: '❌', info: 'ℹ️', warning: '⚠️' };
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('toast-exit');
    toast.addEventListener('animationend', () => toast.remove());
  }, 3500);
}

class Slider {
  constructor(el) {
    this.el      = el;
    this.wrapper = el.querySelector('.slider-wrapper');
    this.slides  = el.querySelectorAll('.slide');
    this.prevBtn = el.querySelector('.slider-prev');
    this.nextBtn = el.querySelector('.slider-next');
    this.dotsEl  = el.querySelector('.slider-dots');
    this.cur     = 0;
    this.total   = this.slides.length;
    this.timer   = null;
    if (this.total) this.init();
  }

  init() {
    this.slides.forEach((_, i) => {
      const d = document.createElement('button');
      d.className = 'dot' + (i === 0 ? ' active' : '');
      d.setAttribute('aria-label', `Слайд ${i + 1}`);
      d.addEventListener('click', () => { this.go(i); this.restart(); });
      this.dotsEl?.appendChild(d);
    });
    this.update();
    this.prevBtn?.addEventListener('click', () => { this.prev(); this.restart(); });
    this.nextBtn?.addEventListener('click', () => { this.next(); this.restart(); });
    let sx = 0;
    this.el.addEventListener('touchstart', e => { sx = e.touches[0].clientX; this.stop(); }, { passive: true });
    this.el.addEventListener('touchend',   e => {
      const dx = sx - e.changedTouches[0].clientX;
      if (Math.abs(dx) > 50) dx > 0 ? this.next() : this.prev();
      this.restart();
    }, { passive: true });
    this.el.addEventListener('mouseenter', () => this.stop());
    this.el.addEventListener('mouseleave', () => this.restart());
    this.restart();
  }

  update() {
    this.wrapper.style.transform = `translateX(-${this.cur * 100}%)`;
    this.dotsEl?.querySelectorAll('.dot').forEach((d, i) =>
      d.classList.toggle('active', i === this.cur)
    );
  }

  go(n)    { this.cur = ((n % this.total) + this.total) % this.total; this.update(); }
  next()   { this.go(this.cur + 1); }
  prev()   { this.go(this.cur - 1); }
  stop()   { clearInterval(this.timer); }
  restart(){ this.stop(); this.timer = setInterval(() => this.next(), 3000); }
}

function initDateInputs() {
  document.querySelectorAll('.date-input').forEach(inp => {
    inp.addEventListener('input', function () {
      const digits = this.value.replace(/\D/g, '').slice(0, 8);
      let out = digits.slice(0, 2);
      if (digits.length >= 3) out += '.' + digits.slice(2, 4);
      if (digits.length >= 5) out += '.' + digits.slice(4, 8);
      this.value = out;
    });
  });
}

function initPasswordToggles() {
  document.querySelectorAll('.toggle-pwd').forEach(btn => {
    btn.addEventListener('click', function () {
      const inp = document.getElementById(this.dataset.target);
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      this.textContent = show ? '🙈' : '👁️';
    });
  });
}

function showErrors(errors) {
  document.querySelectorAll('.field-error').forEach(el => el.remove());
  document.querySelectorAll('.form-control.is-error').forEach(el =>
    el.classList.remove('is-error')
  );
  Object.entries(errors).forEach(([field, msg]) => {
    if (!msg) return;
    const input = document.querySelector(`[name="${field}"]`);
    if (input) {
      input.classList.add('is-error');
      const err = document.createElement('span');
      err.className = 'field-error anim-shake';
      err.innerHTML = `❌ ${msg}`;
      input.closest('.input-wrap')
        ? input.closest('.input-wrap').insertAdjacentElement('afterend', err)
        : input.insertAdjacentElement('afterend', err);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.slider').forEach(el => new Slider(el));
  initDateInputs();
  initPasswordToggles();
});