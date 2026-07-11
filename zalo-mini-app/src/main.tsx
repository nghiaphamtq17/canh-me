import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Page, Spinner, useSnackbar, ZMPRouter} from 'zmp-ui';
import 'zmp-ui/zaui.css';
import './styles.css';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://180.93.113.137';

type Plan = {
  _id?: string;
  id?: string;
  name: string;
  price: number;
  periodLabel?: string;
  durationDays?: number;
  usageLimit?: number;
  features?: string[];
};

type PaymentConfig = {
  qrImageUrl?: string;
  contactZaloUrl?: string;
};

function formatPrice(value: number) {
  return new Intl.NumberFormat('vi-VN', {
    currency: 'VND',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(Number(value || 0));
}

function normalizeQrSource(value?: string) {
  if (!value) return '';
  if (/^https?:\/\//i.test(value) || value.startsWith('data:image/')) return value;
  return `data:image/png;base64,${value.replace(/^data:image\/png;base64,/, '')}`;
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function App() {
  const snackbar = useSnackbar();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({});
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [phone, setPhone] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const qrSource = useMemo(
    () => normalizeQrSource(paymentConfig.qrImageUrl),
    [paymentConfig.qrImageUrl],
  );

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE_URL}/subscription-plans`).then((res) => res.json()),
      fetch(`${API_BASE_URL}/payment-config`).then((res) => res.json()),
    ])
      .then(([nextPlans, nextPaymentConfig]) => {
        setPlans(Array.isArray(nextPlans) ? nextPlans : []);
        setPaymentConfig(nextPaymentConfig || {});
        setSelectedPlan(Array.isArray(nextPlans) ? nextPlans[0] || null : null);
      })
      .catch((error) => {
        snackbar.openSnackbar({
          text: error instanceof Error ? error.message : 'Không tải được bảng giá.',
          type: 'error',
        });
      })
      .finally(() => setLoading(false));
  }, [snackbar]);

  async function submitReceipt() {
    if (!selectedPlan) {
      snackbar.openSnackbar({text: 'Vui lòng chọn gói.', type: 'warning'});
      return;
    }
    if (!phone.trim()) {
      snackbar.openSnackbar({text: 'Vui lòng nhập số điện thoại tài khoản.', type: 'warning'});
      return;
    }
    if (!receipt) {
      snackbar.openSnackbar({text: 'Vui lòng tải ảnh chuyển khoản.', type: 'warning'});
      return;
    }

    setSubmitting(true);
    try {
      const receiptImageDataUrl = await fileToDataUrl(receipt);
      const response = await fetch(`${API_BASE_URL}/mini-app/payment-receipts`, {
        body: JSON.stringify({
          phone: phone.trim(),
          planId: selectedPlan._id || selectedPlan.id,
          receiptImageDataUrl,
        }),
        headers: {'content-type': 'application/json'},
        method: 'POST',
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || 'Không gửi được biên lai.');
      }
      snackbar.openSnackbar({
        text: 'Đã gửi biên lai. Quản trị viên sẽ kiểm tra và kích hoạt gói.',
        type: 'success',
      });
      setReceipt(null);
    } catch (error) {
      snackbar.openSnackbar({
        text: error instanceof Error ? error.message : 'Không gửi được biên lai.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Page className="mini-page">
      <section className="hero">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 512 512" focusable="false">
            <rect width="512" height="512" rx="116" />
            <path className="brand-z" d="M142 156H302L179 356H326" />
            <path className="brand-n" d="M338 356V156L416 356V156" />
            <path className="brand-speed-a" d="M108 394H262" />
            <path className="brand-speed-b" d="M82 432H210" />
            <circle className="brand-dot" cx="414" cy="116" r="34" />
          </svg>
        </span>
        <div>
          <p>Zalo Nhanh</p>
          <h1>Bảng giá và kích hoạt</h1>
        </div>
      </section>

      {loading ? (
        <div className="loading">
          <Spinner />
          <span>Đang tải bảng giá...</span>
        </div>
      ) : (
        <>
          <section className="panel">
            <div className="section-head">
              <h2>Chọn gói</h2>
              <span>{plans.length} gói</span>
            </div>
            <div className="plans">
              {plans.map((plan) => {
                const planId = plan._id || plan.id || plan.name;
                const active = selectedPlan && (selectedPlan._id || selectedPlan.id || selectedPlan.name) === planId;
                return (
                  <button
                    className={`plan ${active ? 'active' : ''}`}
                    key={planId}
                    type="button"
                    onClick={() => setSelectedPlan(plan)}>
                    <strong>{plan.name}</strong>
                    <span>{formatPrice(plan.price)} / {plan.periodLabel || 'gói'}</span>
                    <small>{Number(plan.durationDays || 30)} ngày sử dụng</small>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="section-head">
              <h2>Thanh toán</h2>
              {selectedPlan && <span>{formatPrice(selectedPlan.price)}</span>}
            </div>
            <div className="qr-card">
              {qrSource ? (
                <img src={qrSource} alt="QR chuyển khoản" />
              ) : (
                <span>Quản trị viên chưa cấu hình QR thanh toán.</span>
              )}
            </div>
            <p className="hint">
              Nội dung chuyển khoản: ZALONHANH {phone || 'so-dien-thoai'} {selectedPlan?.name || ''}
            </p>
          </section>

          <section className="panel">
            <div className="section-head">
              <h2>Gửi biên lai</h2>
            </div>
            <label className="field">
              <span>Số điện thoại tài khoản</span>
              <input
                inputMode="tel"
                placeholder="Ví dụ: +84901234567"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Ảnh chuyển khoản</span>
              <input
                accept="image/*"
                type="file"
                onChange={(event) => setReceipt(event.target.files?.[0] || null)}
              />
            </label>
            <button
              className="primary-button"
              disabled={submitting}
              type="button"
              onClick={submitReceipt}>
              {submitting ? 'Đang gửi...' : 'Gửi để kích hoạt'}
            </button>
          </section>
        </>
      )}
    </Page>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ZMPRouter>
      <App />
    </ZMPRouter>
  </React.StrictMode>,
);
