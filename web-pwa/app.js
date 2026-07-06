const DEFAULT_API_BASE_URL = 'https://canh-me.vercel.app';
const TOKEN_KEY = 'canh-me-pwa-token';
const API_BASE_KEY = 'canh-me-pwa-api-base';

const state = {
  authMode: 'login',
  user: null,
  plans: [],
  paymentConfig: null,
  selectedPlan: null,
};

const $ = (id) => document.getElementById(id);

const els = {
  authView: $('authView'),
  accountView: $('accountView'),
  authForm: $('authForm'),
  toggleAuthMode: $('toggleAuthMode'),
  authSubmit: $('authSubmit'),
  fullNameField: $('fullNameField'),
  fullName: $('fullName'),
  phone: $('phone'),
  password: $('password'),
  accountName: $('accountName'),
  accountPhone: $('accountPhone'),
  logoutButton: $('logoutButton'),
  refreshButton: $('refreshButton'),
  currentPlan: $('currentPlan'),
  expiresAt: $('expiresAt'),
  notificationsEnabled: $('notificationsEnabled'),
  trialNotice: $('trialNotice'),
  plansCount: $('plansCount'),
  plansList: $('plansList'),
  loadingOverlay: $('loadingOverlay'),
  loadingText: $('loadingText'),
  toast: $('toast'),
  settingsButton: $('settingsButton'),
  settingsModal: $('settingsModal'),
  apiBaseInput: $('apiBaseInput'),
  saveApiBase: $('saveApiBase'),
  paymentModal: $('paymentModal'),
  paymentPlanName: $('paymentPlanName'),
  paymentPlanPrice: $('paymentPlanPrice'),
  qrBox: $('qrBox'),
  paymentInstruction: $('paymentInstruction'),
  receiptImage: $('receiptImage'),
  submitReceipt: $('submitReceipt'),
  contactButton: $('contactButton'),
};

function getApiBaseUrl() {
  return (localStorage.getItem(API_BASE_KEY) || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function showLoading(text = 'Đang tải...') {
  els.loadingText.textContent = text;
  els.loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
  els.loadingOverlay.classList.add('hidden');
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.add('hidden'), 2800);
}

async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(data?.message || data?.error || 'Không thể kết nối máy chủ.');
  }
  return data;
}

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN') + 'đ';
}

function formatDate(value) {
  if (!value) return 'Không có';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Không có';
  return date.toLocaleDateString('vi-VN');
}

function normalizeQrSource(value) {
  const source = String(value || '').trim();
  if (!source) return '';
  if (/^data:image\//i.test(source)) return source;
  if (/^https?:\/\//i.test(source)) return source;
  if (/^[A-Za-z0-9+/=\s]+$/.test(source) && source.length > 80) {
    return `data:image/png;base64,${source.replace(/\s/g, '')}`;
  }
  return source;
}

function renderAuthMode() {
  const isRegister = state.authMode === 'register';
  els.fullNameField.classList.toggle('hidden', !isRegister);
  els.fullName.required = isRegister;
  els.toggleAuthMode.textContent = isRegister ? 'Đã có tài khoản' : 'Tạo tài khoản';
  els.authSubmit.textContent = isRegister ? 'Tạo tài khoản' : 'Đăng nhập';
}

function renderSession() {
  const loggedIn = Boolean(state.user);
  els.authView.classList.toggle('hidden', loggedIn);
  els.accountView.classList.toggle('hidden', !loggedIn);
}

function renderAccount() {
  const user = state.user;
  if (!user) return;
  const planName = user.subscriptionPlanName || user.subscriptionStatus || 'Trial';
  const isTrial = String(user.subscriptionStatus || '').toLowerCase() === 'trial';

  els.accountName.textContent = user.fullName || 'Người dùng';
  els.accountPhone.textContent = user.phone || '-';
  els.currentPlan.textContent = isTrial ? 'Trial' : planName;
  els.expiresAt.textContent = isTrial ? 'Không có' : formatDate(user.subscriptionExpiresAt);
  els.notificationsEnabled.textContent = user.subscriptionPlanNotificationsEnabled
    ? 'Đã mở'
    : 'Chưa mở';
  els.trialNotice.classList.toggle('hidden', !isTrial);
}

function renderPlans() {
  els.plansCount.textContent = `${state.plans.length} gói`;
  els.plansList.innerHTML = '';
  if (!state.plans.length) {
    els.plansList.innerHTML = '<p class="muted">Chưa có gói đang mở bán.</p>';
    return;
  }

  for (const plan of state.plans) {
    const article = document.createElement('article');
    article.className = 'plan-card';
    const features = Array.isArray(plan.features) ? plan.features : [];
    const featureItems = features.length
      ? features.map((feature) => `<li>${escapeHtml(feature)}</li>`).join('')
      : `<li>${Number(plan.usageLimit || 0)} lượt sử dụng</li><li>Chu kỳ ${labelResetPeriod(plan.resetPeriod)}</li>`;
    article.innerHTML = `
      <header>
        <div>
          <h3>${escapeHtml(plan.name || 'Gói nâng cấp')}</h3>
          <p class="muted">${Number(plan.durationDays || 0)} ngày sử dụng</p>
        </div>
        <span class="price">${formatPrice(plan.price)}/${escapeHtml(plan.periodLabel || 'Gói')}</span>
      </header>
      <ul>${featureItems}</ul>
      <button class="primary-button choose-plan" type="button">Chọn gói này</button>
    `;
    article.querySelector('.choose-plan').addEventListener('click', () => openPaymentModal(plan));
    els.plansList.appendChild(article);
  }
}

function labelResetPeriod(value) {
  return (
    {
      day: 'ngày',
      week: 'tuần',
      month: 'tháng',
      same_day: 'trong ngày',
      none: 'không reset',
    }[value] || 'theo gói'
  );
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'}[char];
  });
}

async function loadDashboard() {
  showLoading('Đang tải dữ liệu...');
  try {
    const [user, plans, paymentConfig] = await Promise.all([
      apiFetch('/auth/me'),
      apiFetch('/subscription-plans'),
      apiFetch('/payment-config'),
    ]);
    state.user = user;
    state.plans = Array.isArray(plans) ? plans : [];
    state.paymentConfig = paymentConfig || {};
    renderSession();
    renderAccount();
    renderPlans();
  } finally {
    hideLoading();
  }
}

async function handleAuth(event) {
  event.preventDefault();
  const isRegister = state.authMode === 'register';
  const body = {
    phone: els.phone.value.trim(),
    password: els.password.value,
  };
  if (isRegister) body.fullName = els.fullName.value.trim();

  showLoading(isRegister ? 'Đang tạo tài khoản...' : 'Đang đăng nhập...');
  try {
    const data = await apiFetch(isRegister ? '/auth/register' : '/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    setToken(data.accessToken || data.token || '');
    await loadDashboard();
    showToast(isRegister ? 'Đã tạo tài khoản.' : 'Đã đăng nhập.');
  } catch (error) {
    showToast(error.message);
  } finally {
    hideLoading();
  }
}

function openPaymentModal(plan) {
  state.selectedPlan = plan;
  els.paymentPlanName.textContent = plan.name || 'Gói nâng cấp';
  els.paymentPlanPrice.textContent = `${formatPrice(plan.price)} / ${plan.periodLabel || 'Gói'}`;
  els.receiptImage.value = '';
  els.contactButton.classList.add('hidden');

  const qrSource = normalizeQrSource(state.paymentConfig?.qrImageUrl);
  els.qrBox.innerHTML = qrSource
    ? `<img src="${escapeHtml(qrSource)}" alt="QR chuyển khoản" />`
    : '<span>Admin chưa cấu hình QR chuyển khoản</span>';

  const phone = state.user?.phone || '';
  els.paymentInstruction.textContent = `Vui lòng chuyển khoản và ghi nội dung: ${plan.name || 'Gói nâng cấp'} - ${phone}. Sau đó upload ảnh xác nhận tại đây.`;
  els.paymentModal.classList.remove('hidden');
}

function closeModals() {
  els.settingsModal.classList.add('hidden');
  els.paymentModal.classList.add('hidden');
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  });
}

async function submitReceipt() {
  if (!state.selectedPlan) return;
  const file = els.receiptImage.files?.[0];
  if (!file) {
    showToast('Vui lòng chọn ảnh xác nhận chuyển khoản.');
    return;
  }

  showLoading('Đang gửi ảnh xác nhận...');
  try {
    const receiptImageDataUrl = await readImageAsDataUrl(file);
    await apiFetch('/payment-receipts', {
      method: 'POST',
      body: JSON.stringify({
        planId: state.selectedPlan._id || state.selectedPlan.id,
        receiptImageDataUrl,
        note: `PWA iOS - ${state.user?.phone || ''}`,
      }),
    });
    els.contactButton.classList.remove('hidden');
    showToast('Đã gửi ảnh xác nhận. Admin sẽ kiểm tra và nâng cấp.');
  } catch (error) {
    showToast(error.message);
  } finally {
    hideLoading();
  }
}

function openContact() {
  const raw = String(state.paymentConfig?.contactZaloUrl || '').trim();
  if (!raw) {
    showToast('Admin chưa cấu hình thông tin liên hệ.');
    return;
  }
  if (/^https?:\/\//i.test(raw) || /^zalo:\/\//i.test(raw)) {
    window.open(raw, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = `tel:${raw.replace(/[^\d+]/g, '')}`;
  }
}

function bindEvents() {
  els.authForm.addEventListener('submit', handleAuth);
  els.toggleAuthMode.addEventListener('click', () => {
    state.authMode = state.authMode === 'login' ? 'register' : 'login';
    renderAuthMode();
  });
  els.logoutButton.addEventListener('click', () => {
    setToken('');
    state.user = null;
    renderSession();
    showToast('Đã đăng xuất.');
  });
  els.refreshButton.addEventListener('click', () => {
    loadDashboard().catch((error) => showToast(error.message));
  });
  els.settingsButton.addEventListener('click', () => {
    els.apiBaseInput.value = getApiBaseUrl();
    els.settingsModal.classList.remove('hidden');
  });
  els.saveApiBase.addEventListener('click', () => {
    localStorage.setItem(API_BASE_KEY, els.apiBaseInput.value.trim() || DEFAULT_API_BASE_URL);
    closeModals();
    showToast('Đã lưu API base URL.');
  });
  document.querySelectorAll('.close-modal').forEach((button) => {
    button.addEventListener('click', closeModals);
  });
  els.submitReceipt.addEventListener('click', submitReceipt);
  els.contactButton.addEventListener('click', openContact);
}

async function bootstrap() {
  bindEvents();
  renderAuthMode();
  renderSession();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  if (getToken()) {
    try {
      await loadDashboard();
    } catch (error) {
      setToken('');
      renderSession();
      showToast(error.message);
    }
  }
}

bootstrap();
