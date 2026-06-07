import React, { Suspense, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bell,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plus,
  Receipt,
  Search,
  Settings,
  Trash2,
  Wallet
} from "lucide-react";
import { Canvas } from "@react-three/fiber";
import { Bounds, Center, useGLTF } from "@react-three/drei";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { api, clearToken, getAuthUrl, getToken, setToken } from "./api";
import "./styles.css";

const chartColors = ["#0f7a65", "#2563eb", "#f59e0b", "#be123c", "#7c3aed", "#475569"];
const logoModelPath = "/models/feeflow-logo.glb";
const emptyForm = {
  provider_id: "",
  plan_id: "",
  custom_name: "",
  start_date: "",
  price: "",
  currency: "TRY",
  billing_cycle: "monthly",
  next_payment_date: "",
  reminder_days_before: 3,
  category: "",
  notes: ""
};

function formatMoney(value, currency = "TRY") {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number(value || 0));
}

function LogoModel() {
  const { scene } = useGLTF(logoModelPath);
  return (
    <Center>
      <primitive object={scene} />
    </Center>
  );
}

class LogoErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <div className="logo-fallback">FF</div>;
    }

    return this.props.children;
  }
}

function FeeFlowLogo3D() {
  return (
    <LogoErrorBoundary>
      <div className="logo-viewport" aria-hidden="true">
        <Canvas camera={{ position: [0, 0, 6], fov: 30 }} gl={{ antialias: true, alpha: true }}>
          <ambientLight intensity={2.8} />
          <hemisphereLight args={["#ffffff", "#dbeafe", 2]} />
          <directionalLight position={[3, 4, 5]} intensity={3} />
          <directionalLight position={[-4, 2, 3]} intensity={1.8} />
          <Suspense fallback={null}>
            <Bounds fit clip observe margin={1.45}>
              <LogoModel />
            </Bounds>
          </Suspense>
        </Canvas>
      </div>
    </LogoErrorBoundary>
  );
}

useGLTF.preload(logoModelPath);

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      const payload = mode === "register" ? form : { email: form.email, password: form.password };
      const data = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify(payload) });
      setToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div>
          <p className="eyebrow">FeeFlow</p>
          <h1>Abonelik odemelerini tek ekranda yonet.</h1>
        </div>
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="segmented">
            <button type="button" className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>
              Giris
            </button>
            <button type="button" className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>
              Kayit
            </button>
          </div>
          {mode === "register" && (
            <label>
              Ad Soyad
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
          )}
          <label>
            E-posta
            <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </label>
          <label>
            Sifre
            <input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary" type="submit">
            {mode === "login" ? "Giris yap" : "Hesap olustur"}
          </button>
          <div className="divider">
            <span>veya</span>
          </div>
          <button className="google-button" type="button" onClick={() => (window.location.href = getAuthUrl("/auth/google"))}>
            <span>G</span>
            Google ile devam et
          </button>
        </form>
      </section>
    </main>
  );
}

function SettingsPanel({ settings, onSaved }) {
  const [form, setForm] = useState(settings);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  async function saveSettings(event) {
    event.preventDefault();
    await api("/settings", { method: "PUT", body: JSON.stringify(form) });
    onSaved();
  }

  return (
    <form className="settings-form" onSubmit={saveSettings}>
      <label>
        Ana para birimi
        <select value={form.preferred_currency || "TRY"} onChange={(event) => setForm({ ...form, preferred_currency: event.target.value })}>
          <option value="TRY">TRY</option>
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
        </select>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={Boolean(form.email_enabled)} onChange={(event) => setForm({ ...form, email_enabled: event.target.checked })} />
        E-posta hatirlatmalari
      </label>
      <button className="ghost icon-button" type="submit">
        <Settings size={17} />
        Kaydet
      </button>
    </form>
  );
}

function GmailImportPanel({ onChanged }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [scannedCount, setScannedCount] = useState(0);

  async function scanGmail() {
    setLoading(true);
    setError("");

    try {
      const data = await api("/integrations/gmail/subscription-scan");
      setSuggestions(data.suggestions || []);
      setScannedCount(data.scanned_count || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function connectGmail() {
    window.location.href = getAuthUrl("/auth/google/gmail");
  }

  async function acceptSuggestion(id) {
    await api(`/integrations/gmail/suggestions/${id}/accept`, { method: "POST" });
    setSuggestions((items) => items.filter((item) => item.id !== id));
    onChanged();
  }

  async function dismissSuggestion(id) {
    await api(`/integrations/gmail/suggestions/${id}/dismiss`, { method: "POST" });
    setSuggestions((items) => items.filter((item) => item.id !== id));
  }

  return (
    <div className="gmail-import">
      <div className="gmail-actions">
        <button className="ghost icon-button" type="button" onClick={connectGmail}>
          <span className="google-mini">G</span>
          Gmail izni ver
        </button>
        <button className="primary icon-button" type="button" onClick={scanGmail} disabled={loading}>
          <Search size={18} />
          {loading ? "Taraniyor" : "Gmail faturalarini tara"}
        </button>
      </div>
      {scannedCount > 0 && <p className="muted">{scannedCount} e-posta incelendi.</p>}
      {error && <p className="error">{error}</p>}
      <div className="suggestion-list">
        {suggestions.map((suggestion) => (
          <article key={suggestion.id} className="suggestion-card">
            <div>
              <strong>{suggestion.detected_name}</strong>
              <span>
                {formatMoney(suggestion.detected_price || 0, suggestion.detected_currency)} · {suggestion.detected_next_payment_date || "Tarih yok"}
              </span>
            </div>
            <small>{Math.round(Number(suggestion.confidence_score || 0) * 100)}%</small>
            <button type="button" onClick={() => acceptSuggestion(suggestion.id)}>
              Ekle
            </button>
            <button type="button" onClick={() => dismissSuggestion(suggestion.id)}>
              Gizle
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

function SubscriptionForm({ providers, onCreated }) {
  const [form, setForm] = useState(emptyForm);
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState("");

  async function loadPlans(providerId) {
    setPlans([]);
    setForm((current) => ({ ...current, provider_id: providerId, plan_id: "" }));

    if (!providerId) {
      return;
    }

    const data = await api(`/providers/${providerId}/plans`);
    setPlans(data.plans);
  }

  function selectPlan(planId) {
    const plan = plans.find((item) => String(item.id) === String(planId));
    setForm({
      ...form,
      plan_id: planId,
      price: plan ? plan.price : form.price,
      currency: plan ? plan.currency : form.currency,
      billing_cycle: plan ? plan.billing_cycle : form.billing_cycle
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      await api("/subscriptions", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          provider_id: form.provider_id ? Number(form.provider_id) : null,
          plan_id: form.plan_id ? Number(form.plan_id) : null,
          price: Number(form.price),
          reminder_days_before: Number(form.reminder_days_before)
        })
      });
      setForm(emptyForm);
      setPlans([]);
      onCreated();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="subscription-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <label>
          Servis
          <select value={form.provider_id} onChange={(event) => loadPlans(event.target.value)}>
            <option value="">Ozel abonelik</option>
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Plan
          <select value={form.plan_id} onChange={(event) => selectPlan(event.target.value)} disabled={!plans.length}>
            <option value="">Plan sec</option>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} · {formatMoney(plan.price, plan.currency)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ozel ad
          <input value={form.custom_name} onChange={(event) => setForm({ ...form, custom_name: event.target.value })} placeholder="Orn. iCloud" />
        </label>
        <label>
          Kategori
          <input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="Eglence, Yazilim" />
        </label>
        <label>
          Baslangic
          <input type="date" value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} />
        </label>
        <label>
          Sonraki odeme
          <input type="date" value={form.next_payment_date} onChange={(event) => setForm({ ...form, next_payment_date: event.target.value })} required />
        </label>
        <label>
          Tutar
          <input type="number" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required />
        </label>
        <label>
          Para birimi
          <input maxLength="3" value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })} />
        </label>
        <label>
          Periyot
          <select value={form.billing_cycle} onChange={(event) => setForm({ ...form, billing_cycle: event.target.value })}>
            <option value="weekly">Haftalik</option>
            <option value="monthly">Aylik</option>
            <option value="yearly">Yillik</option>
          </select>
        </label>
        <label>
          Hatirlatma gunu
          <input type="number" min="0" max="30" value={form.reminder_days_before} onChange={(event) => setForm({ ...form, reminder_days_before: event.target.value })} />
        </label>
      </div>
      {error && <p className="error">{error}</p>}
      <button className="primary icon-button" type="submit">
        <Plus size={18} />
        Ekle
      </button>
    </form>
  );
}

function PaymentCalendar({ subscriptions }) {
  const days = Array.from({ length: 31 }, (_, index) => index + 1);
  const byDay = subscriptions.reduce((acc, subscription) => {
    const day = new Date(subscription.next_payment_date).getDate();
    acc[day] = [...(acc[day] || []), subscription];
    return acc;
  }, {});

  return (
    <div className="calendar-grid">
      {days.map((day) => (
        <div key={day} className={byDay[day] ? "calendar-day has-payment" : "calendar-day"}>
          <strong>{day}</strong>
          {byDay[day]?.slice(0, 2).map((item) => (
            <span key={item.id}>{item.provider_name || item.custom_name}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

function Dashboard({ user, onLogout }) {
  const [providers, setProviders] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [summary, setSummary] = useState({ active_count: 0, monthly_total: 0, yearly_total: 0, current_month_total: 0, preferred_currency: "TRY" });
  const [distribution, setDistribution] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [payments, setPayments] = useState([]);
  const [settings, setSettings] = useState({ preferred_currency: "TRY", email_enabled: 1, sms_enabled: 0, push_enabled: 0 });

  async function loadData() {
    const [providerData, subscriptionData, summaryData, paymentData, settingsData] = await Promise.all([
      api("/providers"),
      api("/subscriptions"),
      api("/subscriptions/summary"),
      api("/payments"),
      api("/settings")
    ]);

    setProviders(providerData.providers);
    setSubscriptions(subscriptionData.subscriptions);
    setSummary(summaryData.summary);
    setDistribution(summaryData.category_distribution || []);
    setUpcoming(summaryData.upcoming);
    setPayments(paymentData.payments);
    setSettings(settingsData.settings);
  }

  useEffect(() => {
    loadData();
  }, []);

  const preferredCurrency = useMemo(() => summary.preferred_currency || settings.preferred_currency || "TRY", [summary, settings]);

  async function markPaid(id) {
    await api(`/subscriptions/${id}/pay`, { method: "POST" });
    loadData();
  }

  async function removeSubscription(id) {
    await api(`/subscriptions/${id}`, { method: "DELETE" });
    loadData();
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <FeeFlowLogo3D />
          <div>
            <p className="eyebrow">FeeFlow</p>
            <h2>Odeme paneli</h2>
          </div>
        </div>
        <nav className="side-nav" aria-label="Panel navigasyonu">
          <a href="#dashboard"><LayoutDashboard size={18} />Dashboard</a>
          <a href="#subscriptions"><ListChecks size={18} />Abonelikler</a>
          <a href="#calendar"><CalendarDays size={18} />Takvim</a>
          <a href="#settings"><Settings size={18} />Ayarlar</a>
        </nav>
        <div className="sidebar-footer">
          <div className="mini-total">
            <span>Aylik toplam</span>
            <strong>{formatMoney(summary.monthly_total, preferredCurrency)}</strong>
          </div>
          <button className="ghost icon-button" onClick={onLogout}>
            <LogOut size={18} />
            Cikis
          </button>
        </div>
      </aside>
      <section className="content" id="dashboard">
        <header className="topbar">
          <div>
            <p className="muted">Merhaba, {user?.name || "FeeFlow kullanicisi"}</p>
            <h1>Aboneliklerin</h1>
          </div>
        </header>

        <section className="stats">
          <article><Wallet size={22} /><span>Bu ay odenecek</span><strong>{formatMoney(summary.current_month_total, preferredCurrency)}</strong></article>
          <article><Receipt size={22} /><span>Aylik toplam</span><strong>{formatMoney(summary.monthly_total, preferredCurrency)}</strong></article>
          <article><Bell size={22} /><span>Yaklasan</span><strong>{upcoming.length}</strong></article>
          <article><CreditCard size={22} /><span>Aktif abonelik</span><strong>{summary.active_count}</strong></article>
        </section>

        <section className="analytics-grid" id="calendar">
          <div className="panel">
            <div className="panel-heading"><h2>Harcama dagilimi</h2></div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={distribution} dataKey="value" nameKey="name" innerRadius={54} outerRadius={88} paddingAngle={3}>
                    {distribution.map((entry, index) => <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />)}
                  </Pie>
                  <Tooltip formatter={(value) => formatMoney(value, preferredCurrency)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="panel">
            <div className="panel-heading"><h2>Yaklasan odemeler takvimi</h2></div>
            <PaymentCalendar subscriptions={subscriptions} />
          </div>
        </section>

        <section className="workspace" id="subscriptions">
          <div className="panel">
            <div className="panel-heading"><h2>Yeni abonelik</h2></div>
            <SubscriptionForm providers={providers} onCreated={loadData} />
          </div>
          <div className="panel">
            <div className="panel-heading"><h2>Takip listesi</h2></div>
            <div className="subscription-list">
              {subscriptions.map((subscription) => (
                <article className="subscription-card" key={subscription.id}>
                  <span className="brand-dot" style={{ background: subscription.brand_color || "#1f2937" }} />
                  <div>
                    <strong>{subscription.provider_name || subscription.custom_name}</strong>
                    <span><CalendarDays size={14} />{subscription.next_payment_date} · {subscription.plan_name || subscription.billing_cycle}</span>
                  </div>
                  <b>{formatMoney(subscription.price, subscription.currency)}</b>
                  <button title="Odendi olarak isaretle" onClick={() => markPaid(subscription.id)}><CreditCard size={18} /></button>
                  <button title="Sil" onClick={() => removeSubscription(subscription.id)}><Trash2 size={18} /></button>
                </article>
              ))}
              {!subscriptions.length && <p className="muted">Henuz abonelik yok.</p>}
            </div>
          </div>
        </section>

        <section className="analytics-grid" id="settings">
          <div className="panel">
            <div className="panel-heading"><h2>Kullanici ayarlari</h2></div>
            <SettingsPanel settings={settings} onSaved={loadData} />
          </div>
          <div className="panel">
            <div className="panel-heading"><h2>Gmail otomatik kesif</h2></div>
            <GmailImportPanel onChanged={loadData} />
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><h2>Odeme gecmisi</h2></div>
          <div className="history">
            {payments.slice(0, 8).map((payment) => (
              <div key={payment.id}>
                <span>{payment.subscription_name}</span>
                <strong>{formatMoney(payment.amount, payment.currency)}</strong>
                <time>{payment.paid_at}</time>
              </div>
            ))}
            {!payments.length && <p className="muted">Odeme kaydi bulunmuyor.</p>}
          </div>
        </section>
      </section>
    </main>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    async function boot() {
      const params = new URLSearchParams(window.location.search);
      const tokenFromOAuth = params.get("token");

      if (tokenFromOAuth) {
        setToken(tokenFromOAuth);
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      if (!getToken()) {
        setLoading(false);
        return;
      }

      try {
        const data = await api("/auth/me");
        setUser(data.user);
      } catch {
        clearToken();
      } finally {
        setLoading(false);
      }
    }

    boot();
  }, []);

  if (loading) {
    return <div className="loading">FeeFlow yukleniyor...</div>;
  }

  if (!user) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return <Dashboard user={user} onLogout={() => { clearToken(); setUser(null); }} />;
}

createRoot(document.getElementById("root")).render(<App />);
