import { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Sparkles, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CURRENCIES } from '../utils/format';

export function AuthPage() {
  const { login, register, demoLogin } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState('USD');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login({ email: email.trim(), password });
        notify('Welcome back to SplitLedger!');
      } else {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
          defaultCurrency,
        });
        notify('Account created successfully!');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setBusy(true);
    try {
      await demoLogin();
      notify('Signed in as Alex Morgan (Demo Account)');
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <section className="auth-hero">
        <div className="brand" style={{ color: '#fff' }}>
          <span className="brand__logo">
            <Wallet size={22} />
          </span>
          <div>
            <div className="brand__name" style={{ fontSize: '1.3rem' }}>
              SplitLedger
            </div>
            <div style={{ fontSize: '0.82rem', opacity: 0.8 }}>
              Smart Expense & Group Settlement Platform
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxInlineSize: '460px' }}>
          <h1 style={{ fontSize: 'clamp(2rem, 3.2vw, 2.75rem)', fontWeight: 800, lineHeight: 1.15 }}>
            Split expenses fairly. Settle balances in fewer transfers.
          </h1>
          <p style={{ fontSize: '1.05rem', opacity: 0.88, lineHeight: 1.6 }}>
            Track shared trips, apartments, and group events with exact integer-cent precision,
            four flexible split methods, real-time debt simplification, and pending payment tracking.
          </p>

          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.7rem' }}>
            {[
              'Equal, Exact, Percentage, and Shares expense splitting',
              'Automatic net balance & minimum-transfer settlement engine',
              'Pending vs completed payment lifecycle with group RBAC',
              'Interactive spending analytics & instant Redis-cached summaries',
            ].map((item) => (
              <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.94rem' }}>
                <CheckCircle2 size={18} style={{ color: '#6ee7b7', flexShrink: 0 }} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div style={{ fontSize: '0.82rem', opacity: 0.72 }}>
          Built with MongoDB, Express, React & Redis
        </div>
      </section>

      <section className="auth-panel">
        <div className="card auth-card" style={{ padding: '2rem' }}>
          <div style={{ marginBlockEnd: '1.5rem' }}>
            <div className="tabs" style={{ inlineSize: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', marginBlockEnd: '1.25rem' }}>
              <button
                type="button"
                className={`tab-btn ${mode === 'login' ? 'tab-btn--active' : ''}`}
                style={{ justifyContent: 'center' }}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`tab-btn ${mode === 'register' ? 'tab-btn--active' : ''}`}
                style={{ justifyContent: 'center' }}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                Create Account
              </button>
            </div>

            <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-muted" style={{ fontSize: '0.88rem', marginBlockStart: '0.25rem' }}>
              {mode === 'login'
                ? 'Sign in to manage your groups, expenses, and settlements.'
                : 'Start tracking shared expenses with friends or roommates.'}
            </p>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && (
              <div className="badge badge--negative" style={{ padding: '0.65rem 0.85rem', borderRadius: '8px' }}>
                {error}
              </div>
            )}

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name" className="field__label">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  className="input"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email" className="field__label">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                className="input"
                required
                autoComplete="email"
                autocorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password" className="field__label">
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  style={{ paddingInlineEnd: '2.75rem' }}
                />
                <button
                  type="button"
                  className="btn btn--ghost btn--icon"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  style={{
                    position: 'absolute',
                    insetInlineEnd: '0.25rem',
                    insetBlockStart: '50%',
                    transform: 'translateY(-50%)',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-currency" className="field__label">
                  Default Currency
                </label>
                <select
                  id="auth-currency"
                  className="select"
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value)}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button type="submit" className="btn btn--primary" disabled={busy}>
              <span>{busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div
            style={{
              marginBlockStart: '1.25rem',
              paddingBlockStart: '1.25rem',
              borderBlockStart: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
            }}
          >
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleDemo}
              disabled={busy}
            >
              <Sparkles size={16} />
              <span>Explore Instant Demo Workspace</span>
            </button>
            <p className="text-muted" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
              Seeds realistic groups, expenses across all 4 split modes, and pending settlements.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
