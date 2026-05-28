import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, MapPin, AlertTriangle, Users, ShieldAlert, Tag } from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { API, formatApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';

const REFRESH_INTERVAL_MS = 30_000; // 30 s live refresh

export function Onsite() {
  const { show } = useToast();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState(''); // active label filter
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  const load = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const { data } = await API.get('/onsite/today');
      setData(data);
      setLastUpdate(new Date());
    } catch (e) { show(formatApiError(e), 'error'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [show]);

  useEffect(() => {
    load();
    const id = setInterval(() => load(false), REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [load]);

  if (loading) return <div className="page-container muted">Wird geladen…</div>;
  if (!data) return null;

  const filteredProps = data.properties
    .map(p => ({
      ...p,
      floors: p.floors
        .map(f => ({
          ...f,
          people: filter ? f.people.filter(x => x.labels.includes(filter)) : f.people,
        }))
        .filter(f => f.people.length > 0),
    }))
    .filter(p => p.floors.length > 0);

  const filteredCount = filteredProps.reduce((s, p) => s + p.floors.reduce((ss, f) => ss + f.people.length, 0), 0);

  return (
    <div className="page-container" data-testid="onsite-page">
      <div className="page-header">
        <div className="flex items-center gap-2" style={{ marginBottom: 12 }}>
          <span className="bund-tag" style={{ background: 'var(--danger)' }}>
            <ShieldAlert size={11} style={{ marginRight: 4 }} />
            Notfall-Übersicht
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--success)', fontWeight: 600 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)', display: 'inline-block', boxShadow: '0 0 0 4px rgba(31,122,77,0.15)' }} />
            LIVE · automatische Aktualisierung alle 30 s
          </span>
        </div>
        <h1 className="page-title">Heute vor Ort</h1>
        <p className="page-subtitle">
          Funktionsträger mit aktiver Arbeitsplatzbuchung — gruppiert nach Liegenschaft und Etage.
          Erfüllt §1.6 der Leistungsbeschreibung (schnelles Auffinden in Notfallsituationen).
        </p>
      </div>

      {/* KPI strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 22 }}>
        <KpiTile icon={Users} label="Beschäftigte heute eingebucht" value={data.total_onsite} color="var(--accent-color)" />
        <KpiTile icon={ShieldAlert} label="Davon Funktionsträger" value={data.total_with_label} color="var(--danger)" emphasize />
        <KpiTile icon={MapPin} label="Liegenschaften aktiv" value={data.properties.length} color="var(--success)" />
        <KpiTile icon={Tag} label="Label-Typen aktiv" value={data.label_counts.length} color="var(--gold)" />
      </div>

      {/* Label filter chips */}
      <div className="section-card" style={{ marginBottom: 18, padding: 18 }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          <div className="flex items-center gap-2">
            <Tag size={16} color="var(--text-secondary)" />
            <strong style={{ fontSize: '0.95rem' }}>Nach Funktion filtern</strong>
          </div>
          <button className="btn-ghost" onClick={() => load(true)} disabled={refreshing} data-testid="onsite-refresh-button">
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Aktualisiert…' : 'Jetzt aktualisieren'}
          </button>
        </div>
        <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
          <button
            className={`filter-btn ${filter === '' ? 'active' : ''}`}
            onClick={() => setFilter('')}
            data-testid="onsite-filter-all"
            style={{ background: filter === '' ? 'var(--surface-color)' : 'var(--bg-soft)' }}
          >
            Alle ({data.total_with_label})
          </button>
          {data.label_counts.map(l => (
            <button
              key={l.name}
              onClick={() => setFilter(filter === l.name ? '' : l.name)}
              data-testid={`onsite-filter-${l.name}`}
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-full)',
                background: filter === l.name ? l.color : `${l.color}1a`,
                color: filter === l.name ? 'white' : l.color,
                fontSize: '0.82rem',
                fontWeight: 600,
                border: `1.5px solid ${l.color}`,
                transition: 'all var(--transition-fast)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {l.name}
              <span style={{
                background: filter === l.name ? 'rgba(255,255,255,0.25)' : l.color,
                color: 'white',
                borderRadius: 'var(--radius-full)',
                padding: '1px 7px',
                fontSize: '0.7rem',
                fontWeight: 700,
              }}>{l.count}</span>
            </button>
          ))}
        </div>
        {lastUpdate && (
          <div className="small muted" style={{ marginTop: 12 }}>
            Letzte Aktualisierung: {format(lastUpdate, 'HH:mm:ss', { locale: de })} Uhr · zeigt {filteredCount} Personen
          </div>
        )}
      </div>

      {/* Empty state */}
      {filteredCount === 0 && (
        <div className="empty-state" data-testid="onsite-empty">
          <AlertTriangle size={28} color="var(--warning)" />
          <p style={{ marginTop: 10 }}>
            {filter
              ? `Keine eingebuchten Beschäftigten mit Label „${filter}" heute.`
              : 'Heute sind keine Funktionsträger eingebucht.'}
          </p>
        </div>
      )}

      {/* Properties */}
      <div className="flex-col" style={{ gap: 18 }}>
        {filteredProps.map(prop => (
          <div key={prop.id} className="section-card" data-testid={`onsite-property-${prop.id}`}>
            <div className="flex items-center justify-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
              <div className="flex items-center gap-2">
                <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-md)', background: 'var(--accent-soft)', color: 'var(--accent-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <MapPin size={18} />
                </div>
                <div>
                  <h2 style={{ marginBottom: 0, fontSize: '1.1rem' }}>{prop.name}</h2>
                  <div className="small muted">
                    {prop.floors.reduce((s, f) => s + f.people.length, 0)} Personen · {prop.floors.length} Etagen
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
              {prop.floors.map(floor => (
                <div key={floor.id} style={{ background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)', padding: 14 }} data-testid={`onsite-floor-${floor.id}`}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, marginBottom: 10 }}>
                    {floor.name} · {floor.people.length} {floor.people.length === 1 ? 'Person' : 'Personen'}
                  </div>
                  <div className="flex-col" style={{ gap: 8 }}>
                    {floor.people.map(person => (
                      <PersonCard key={person.user_id} person={person} labelMeta={data.label_counts} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <style>{`
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

function KpiTile({ icon: Icon, label, value, color, emphasize }) {
  return (
    <div style={{
      padding: 18,
      background: emphasize ? `linear-gradient(135deg, ${color}, ${color}dd)` : 'var(--surface-color)',
      borderRadius: 'var(--radius-lg)',
      border: emphasize ? 'none' : '1px solid var(--border-color)',
      color: emphasize ? 'white' : 'var(--text-primary)',
      boxShadow: emphasize ? '0 8px 20px -8px rgba(183,28,28,0.4)' : 'var(--shadow-sm)',
    }}>
      <div className="flex items-center gap-2" style={{ marginBottom: 8, opacity: emphasize ? 0.9 : 1 }}>
        <Icon size={16} color={emphasize ? 'white' : color} />
        <span style={{ fontSize: '0.78rem', fontWeight: 500, color: emphasize ? 'rgba(255,255,255,0.9)' : 'var(--text-secondary)' }}>{label}</span>
      </div>
      <div style={{ fontSize: '2rem', fontWeight: 700, fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>{value}</div>
    </div>
  );
}

function PersonCard({ person, labelMeta }) {
  const colorFor = (label) => labelMeta.find(l => l.name === label)?.color || '#003c7d';
  const initials = person.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div style={{
      background: 'white',
      borderRadius: 'var(--radius-sm)',
      padding: 10,
      border: '1px solid var(--border-color)',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
    }} data-testid={`onsite-person-${person.user_id}`}>
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        background: `linear-gradient(135deg, ${colorFor(person.labels[0])}, ${colorFor(person.labels[0])}cc)`,
        color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontWeight: 600, fontSize: '0.72rem', flexShrink: 0,
      }}>{initials}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{person.name}</div>
        <div className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <MapPin size={10} /> {person.desk_name}
        </div>
        <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 3 }}>
          {person.labels.map(l => (
            <span key={l} style={{
              fontSize: '0.66rem',
              fontWeight: 600,
              padding: '1px 6px',
              borderRadius: 'var(--radius-full)',
              background: `${colorFor(l)}22`,
              color: colorFor(l),
            }}>{l}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
