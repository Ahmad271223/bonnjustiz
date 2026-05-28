import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatApiError } from '../lib/api';
import { ShieldCheck, Lock, Building2 } from 'lucide-react';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(name, email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout" data-testid="register-page">
      <div className="auth-brand">
        <div className="auth-brand-content">
          <div className="flex items-center gap-4" style={{ marginBottom: 18 }}>
            <span className="cockade" style={{ width: 32, height: 32 }} />
            <span style={{ fontWeight: 600, letterSpacing: '0.04em' }}>BUNDESAMT FÜR JUSTIZ</span>
          </div>
          <h1>Willkommen im Dienstbetrieb.</h1>
          <p>
            Legen Sie ein Konto an, um Arbeitsplätze, Konferenzräume und Parkplätze
            in den Liegenschaften des BfJ zu buchen.
          </p>
          <div className="auth-pillars">
            <div className="auth-pillar"><ShieldCheck size={14} /> DSGVO &amp; BDSG</div>
            <div className="auth-pillar"><Lock size={14} /> ISO/IEC 27001</div>
            <div className="auth-pillar"><Building2 size={14} /> Hosting in DE (C5)</div>
          </div>
        </div>
      </div>

      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <h2>Konto anlegen</h2>
          <p className="lead">Neuregistrierung für Beschäftigte des Bundesamts für Justiz.</p>

          {error && <div className="error-banner" data-testid="register-error">{error}</div>}

          <div className="form-row">
            <label htmlFor="name">Vor- und Nachname</label>
            <input id="name" type="text" required value={name} onChange={(e) => setName(e.target.value)} data-testid="register-name-input" />
          </div>
          <div className="form-row">
            <label htmlFor="email">Dienstliche E-Mail</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="register-email-input" />
          </div>
          <div className="form-row">
            <label htmlFor="password">Passwort (min. 6 Zeichen)</label>
            <input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} data-testid="register-password-input" />
          </div>

          <button type="submit" className="btn-primary full-width" disabled={loading} data-testid="register-submit-button" style={{ marginTop: 8 }}>
            {loading ? 'Konto wird erstellt…' : 'Konto erstellen'}
          </button>

          <p style={{ marginTop: 24, textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Bereits registriert? <Link to="/login" data-testid="login-link">Zum Login</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
