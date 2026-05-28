import React, { useEffect, useState } from 'react';
import { API, formatApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Monitor, Calendar as CalIcon, Car, Building2 } from 'lucide-react';

export function Analytics() {
  const { show } = useToast();
  const [overview, setOverview] = useState(null);
  const [byProp, setByProp] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [o, p] = await Promise.all([
          API.get('/analytics/overview'),
          API.get('/analytics/by-property'),
        ]);
        setOverview(o.data);
        setByProp(p.data);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, []);

  if (!overview) return <div className="page-container muted">Wird geladen…</div>;

  const t = overview.today;
  const totals = overview.totals;

  return (
    <div className="page-container" data-testid="analytics-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Auslastung</span>
        <h1 className="page-title">Auslastungs- und Bedarfsanalyse</h1>
        <p className="page-subtitle">Detaillierte Auswertung über alle Liegenschaften und Ressourcentypen.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 24 }}>
        <KpiCard icon={Monitor} label="Arbeitsplätze (heute)" value={`${t.desks_booked}/${totals.desks}`} pct={pct(t.desks_booked, totals.desks)} color="var(--accent-color)" />
        <KpiCard icon={CalIcon} label="Räume (heute)" value={`${t.rooms_booked}/${totals.rooms}`} pct={pct(t.rooms_booked, totals.rooms)} color="var(--success)" />
        <KpiCard icon={Car} label="Parkplätze (heute)" value={`${t.parkings_booked}/${totals.parkings}`} pct={pct(t.parkings_booked, totals.parkings)} color="var(--warning)" />
        <KpiCard icon={Building2} label="Lizenzen" value={`${overview.licenses.used}/${overview.licenses.total}`} pct={pct(overview.licenses.used, overview.licenses.total)} color="var(--gold)" />
      </div>

      <div className="section-card" style={{ marginBottom: 22 }} data-testid="timeline-card">
        <h2>Auslastung der letzten 14 Tage</h2>
        <div style={{ width: '100%', height: 320, marginTop: 14 }}>
          <ResponsiveContainer>
            <LineChart data={overview.timeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="desks" stroke="#003c7d" strokeWidth={2} dot={false} name="Arbeitsplätze" />
              <Line type="monotone" dataKey="rooms" stroke="#1f7a4d" strokeWidth={2} dot={false} name="Räume" />
              <Line type="monotone" dataKey="parkings" stroke="#c47800" strokeWidth={2} dot={false} name="Parkplätze" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="section-card" data-testid="property-card">
        <h2>Auslastung nach Liegenschaft (heute)</h2>
        <div style={{ width: '100%', height: 320, marginTop: 14 }}>
          <ResponsiveContainer>
            <BarChart data={byProp}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="desks_booked" fill="#003c7d" name="Arbeitsplätze" />
              <Bar dataKey="rooms_booked" fill="#1f7a4d" name="Räume" />
              <Bar dataKey="parkings_booked" fill="#c47800" name="Parkplätze" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {byProp.map(p => (
            <div key={p.id} style={{ padding: 14, background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)' }} data-testid={`property-summary-${p.id}`}>
              <strong>{p.name}</strong>
              <div className="small muted" style={{ marginTop: 4 }}>
                Arbeitsplätze: {p.desks_booked}/{p.desks} · Räume: {p.rooms_booked}/{p.rooms} · Parkplätze: {p.parkings_booked}/{p.parkings}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;

function KpiCard({ icon: Icon, label, value, pct, color }) {
  return (
    <div style={{ padding: 18, background: 'var(--surface-color)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }}>
      <div className="flex items-center gap-2" style={{ marginBottom: 8 }}>
        <Icon size={16} color={color} />
        <span className="small muted">{label}</span>
      </div>
      <div style={{ fontSize: '1.6rem', fontWeight: 700, fontFamily: 'var(--font-display)' }}>{value}</div>
      <div className="progress-bar" style={{ marginTop: 8 }}>
        <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="small muted" style={{ marginTop: 6 }}>{pct}% Auslastung</div>
    </div>
  );
}
