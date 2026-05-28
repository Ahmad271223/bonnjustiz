import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatApiError } from '../lib/api';
import { ShieldCheck, Lock, Building2 } from 'lucide-react';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const fillAdmin = () => { setEmail('admin@bfj.bund.de'); setPassword('Admin123!'); };
  const fillUser = () => { setEmail('user@bfj.bund.de'); setPassword('User123!'); };

  return (
    <div className="auth-layout" data-testid="login-page">
      <div className="auth-brand">
        <div className="auth-brand-content">
          <div className="flex items-center gap-4" style={{ marginBottom: 18 }}>
            <span className="cockade" style={{ width: 32, height: 32 }} />
            <span style={{ fontWeight: 600, letterSpacing: '0.04em' }}>BUNDESAMT FÜR JUSTIZ</span>
          </div>
          <h1>Raum-, Arbeitsplatz- und Parkplatzbuchung.</h1>
          <p>
            Die zentrale Buchungsplattform für Beschäftigte des Bundesamts für Justiz —
            DSGVO-konform, ISO 27001-zertifiziert, gehostet in Deutschland.
          </p>
          <div className="auth-pillars">
            <div className="auth-pillar"><ShieldCheck size={14} /> DSGVO &amp; BDSG</div>
            <div className="auth-pillar"><Lock size={14} /> ISO/IEC 27001</div>
            <div className="auth-pillar"><Building2 size={14} /> Hosting in DE (C5)</div>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 1, fontSize: '0.78rem', color: 'rgba(255,255,255,0.55)' }}>
          © {new Date().getFullYear()} BfJ • Vergabeverfahren „Beschaffung eines Raumbuchungs- und Parkplatzbuchungstools“
        </div>
      </div>

      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <h2>Anmeldung</h2>
          <p className="lead">Bitte melden Sie sich mit Ihrer dienstlichen E-Mail an.</p>

          {error && <div className="error-banner" data-testid="login-error">{error}</div>}

          <div className="form-row">
            <label htmlFor="email">Dienstliche E-Mail</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="login-email-input"
            />
          </div>
          <div className="form-row">
            <label htmlFor="password">Passwort</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="login-password-input"
            />
          </div>

          <button
            type="submit"
            className="btn-primary full-width"
            disabled={loading}
            data-testid="login-submit-button"
            style={{ marginTop: 8 }}
          >
            {loading ? 'Anmeldung läuft…' : 'Anmelden'}
          </button>

          <div style={{ marginTop: 24, padding: 14, background: 'var(--accent-soft)', borderRadius: 'var(--radius-md)', fontSize: '0.82rem' }}>
            <div style={{ fontWeight: 600, marginBottom: 8, color: 'var(--accent-deep)' }}>Demo-Zugänge</div>
            <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn-ghost" onClick={fillAdmin} data-testid="fill-admin-button" style={{ fontSize: '0.8rem', padding: '6px 12px' }}>
                Admin verwenden
              </button>
              <button type="button" className="btn-ghost" onClick={fillUser} data-testid="fill-user-button" style={{ fontSize: '0.8rem', padding: '6px 12px' }}>
                Beschäftigter verwenden
              </button>
            </div>
          </div>

          <p style={{ marginTop: 24, textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Noch kein Konto? <Link to="/register" data-testid="register-link">Jetzt registrieren</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
