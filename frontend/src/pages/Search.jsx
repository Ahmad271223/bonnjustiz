import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, User, Mail, Tag } from 'lucide-react';
import { API, formatApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';

export function Search() {
  const [params, setParams] = useSearchParams();
  const { show } = useToast();
  const [q, setQ] = useState(params.get('q') || '');
  const [results, setResults] = useState({ users: [], desks: [] });
  const [loading, setLoading] = useState(false);

  const runSearch = async (term) => {
    if (!term.trim()) return;
    setLoading(true);
    try {
      const { data } = await API.get('/search', { params: { q: term } });
      setResults(data);
    } catch (e) { show(formatApiError(e), 'error'); } finally { setLoading(false); }
  };

  useEffect(() => {
    const t = params.get('q');
    if (t) { setQ(t); runSearch(t); }
  }, [params]);

  const submit = (e) => {
    e.preventDefault();
    setParams({ q });
    runSearch(q);
  };

  return (
    <div className="page-container" data-testid="search-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Personensuche</span>
        <h1 className="page-title">Personen- und Ressourcensuche</h1>
        <p className="page-subtitle">Wo sitzt jemand heute? Welche Arbeitsplätze entsprechen Ihren Kriterien?</p>
      </div>

      <form onSubmit={submit} className="booking-toolbar">
        <div className="search-bar">
          <SearchIcon size={18} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Name, E-Mail oder Arbeitsplatz suchen…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            data-testid="search-input"
          />
        </div>
        <button type="submit" className="btn-primary" data-testid="search-submit-button">Suchen</button>
      </form>

      {loading && <div className="muted">Wird gesucht…</div>}

      {results.users.length > 0 && (
        <div className="section-card" style={{ marginBottom: 18 }} data-testid="search-users-card">
          <h2>Personen ({results.users.length})</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12, marginTop: 12 }}>
            {results.users.map(u => (
              <div key={u.id} style={{ padding: 14, background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)' }} data-testid={`search-user-${u.id}`}>
                <div className="flex items-center gap-2"><User size={16} color="var(--accent-color)" /><strong>{u.name}</strong></div>
                <div className="small muted" style={{ marginTop: 4 }}><Mail size={12} style={{ verticalAlign: 'middle' }} /> {u.email}</div>
                {u.labels && u.labels.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    {u.labels.map(l => (
                      <span key={l} style={{ background: 'var(--accent-soft)', color: 'var(--accent-color)', padding: '2px 8px', borderRadius: 'var(--radius-full)', fontSize: '0.72rem', marginRight: 4, fontWeight: 500 }}>
                        <Tag size={10} style={{ verticalAlign: 'middle', marginRight: 3 }} />{l}
                      </span>
                    ))}
                  </div>
                )}
                {u.booking_today ? (
                  <div className="small" style={{ marginTop: 8, color: 'var(--success)' }}>
                    Heute: {u.booking_today.resource_name}
                  </div>
                ) : (
                  <div className="small muted" style={{ marginTop: 8 }}>Keine sichtbare Buchung heute</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {results.desks.length > 0 && (
        <div className="section-card" data-testid="search-desks-card">
          <h2>Arbeitsplätze ({results.desks.length})</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10, marginTop: 12 }}>
            {results.desks.map(d => (
              <div key={d.id} style={{ padding: 12, background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)' }} data-testid={`search-desk-${d.id}`}>
                <strong>{d.name}</strong>
                <div className="small muted">{d.type} · {d.equipment?.join(', ')}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && q && results.users.length === 0 && results.desks.length === 0 && (
        <div className="empty-state">Keine Treffer für „{q}"</div>
      )}
    </div>
  );
}
