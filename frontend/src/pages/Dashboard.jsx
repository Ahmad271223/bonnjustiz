import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { Monitor, Calendar, Car, Trash2, X } from 'lucide-react';
import { API, formatApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Dashboard.css';

export function Dashboard() {
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [myBookings, setMyBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [ov, bk] = await Promise.all([
        API.get('/analytics/overview'),
        API.get('/bookings', { params: { mine: true } }),
      ]);
      setOverview(ov.data);
      setMyBookings(bk.data);
    } catch (e) {
      show(formatApiError(e), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    try {
      await API.delete(`/bookings/${id}`);
      show('Buchung storniert', 'success');
      load();
    } catch (e) {
      show(formatApiError(e), 'error');
    }
  };

  if (loading) {
    return <div className="page-container muted">Wird geladen…</div>;
  }

  const today = new Date().toISOString().slice(0, 10);
  const todayBookings = myBookings.filter((b) => b.date === today);
  const upcoming = myBookings.filter((b) => b.date > today).sort((a, b) => a.date.localeCompare(b.date));

  const t = overview?.today || {};
  const totals = overview?.totals || {};

  const pct = (used, total) => total ? Math.round((used / total) * 100) : 0;

  return (
    <div className="page-container" data-testid="dashboard-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Übersicht</span>
        <h1 className="page-title">Guten Tag, {user?.name?.split(' ')[0]}</h1>
        <p className="page-subtitle">
          {format(new Date(), "EEEE, d. MMMM yyyy", { locale: de })} — Ihre Buchungen und die aktuelle Auslastung im Überblick.
        </p>
      </div>

      <div className="dashboard-grid">
        <div className="stat-card" data-testid="stat-desks">
          <div className="stat-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent-color)' }}>
            <Monitor size={22} />
          </div>
          <div className="stat-info" style={{ flex: 1 }}>
            <h3>Arbeitsplätze heute</h3>
            <div className="stat-value">{t.desks_free} <span className="muted" style={{ fontWeight: 400, fontSize: '0.9rem' }}>/ {totals.desks}</span></div>
            <div className="stat-meta">{t.desks_booked} belegt ({pct(t.desks_booked, totals.desks)}%)</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct(t.desks_booked, totals.desks)}%` }} /></div>
          </div>
        </div>

        <div className="stat-card" data-testid="stat-rooms">
          <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
            <Calendar size={22} />
          </div>
          <div className="stat-info" style={{ flex: 1 }}>
            <h3>Besprechungsräume</h3>
            <div className="stat-value">{totals.rooms}</div>
            <div className="stat-meta">{t.rooms_booked} Slot-Buchungen heute</div>
          </div>
        </div>

        <div className="stat-card" data-testid="stat-parkings">
          <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
            <Car size={22} />
          </div>
          <div className="stat-info" style={{ flex: 1 }}>
            <h3>Parkplätze heute</h3>
            <div className="stat-value">{t.parkings_free} <span className="muted" style={{ fontWeight: 400, fontSize: '0.9rem' }}>/ {totals.parkings}</span></div>
            <div className="stat-meta">{t.parkings_booked} belegt ({pct(t.parkings_booked, totals.parkings)}%)</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct(t.parkings_booked, totals.parkings)}%` }} /></div>
          </div>
        </div>

        <div className="stat-card" data-testid="stat-licenses">
          <div className="stat-icon" style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}>
            <Calendar size={22} />
          </div>
          <div className="stat-info" style={{ flex: 1 }}>
            <h3>Lizenznutzung</h3>
            <div className="stat-value">{overview?.licenses?.used} <span className="muted" style={{ fontWeight: 400, fontSize: '0.9rem' }}>/ {overview?.licenses?.total}</span></div>
            <div className="stat-meta">{overview?.licenses?.free} frei</div>
          </div>
        </div>
      </div>

      <div className="dashboard-content">
        <div className="section-card" data-testid="my-bookings-card">
          <h2>Meine Buchungen</h2>
          {todayBookings.length === 0 && upcoming.length === 0 ? (
            <div className="empty-state">
              <p>Sie haben aktuell keine Buchungen.</p>
              <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('/desks')} data-testid="empty-book-button">
                Jetzt buchen
              </button>
            </div>
          ) : (
            <div className="booking-list">
              {[...todayBookings, ...upcoming].slice(0, 10).map((b) => {
                let Icon = Monitor, route = '/desks';
                if (b.resource_type === 'room') { Icon = Calendar; route = '/rooms'; }
                if (b.resource_type === 'parking') { Icon = Car; route = '/parking'; }
                return (
                  <div key={b.id} className="booking-item" data-testid={`booking-row-${b.id}`}>
                    <div className="booking-icon"><Icon size={18} /></div>
                    <div className="booking-details">
                      <h4>{b.resource_name}{b.time_slot ? ` · ${b.time_slot}` : ''}</h4>
                      <p>
                        {format(parseISO(b.date), 'EEEE, d. MMMM yyyy', { locale: de })}
                        {b.is_anonymous && ' · anonyme Buchung'}
                      </p>
                    </div>
                    <button className="btn-ghost" onClick={() => navigate(route)} data-testid={`view-booking-${b.id}`}>
                      Anzeigen
                    </button>
                    <button className="icon-btn" onClick={() => cancel(b.id)} title="Stornieren" data-testid={`cancel-booking-${b.id}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="section-card" data-testid="quick-actions-card">
          <h2>Schnellzugriff</h2>
          <div className="quick-actions">
            <button className="action-btn" onClick={() => navigate('/desks')} data-testid="quick-desks">
              <Monitor size={18} /> Arbeitsplatz buchen
            </button>
            <button className="action-btn" onClick={() => navigate('/rooms')} data-testid="quick-rooms">
              <Calendar size={18} /> Konferenzraum buchen
            </button>
            <button className="action-btn" onClick={() => navigate('/parking')} data-testid="quick-parking">
              <Car size={18} /> Parkplatz buchen
            </button>
            <button className="action-btn" onClick={() => navigate('/onsite')} data-testid="quick-onsite">
              Heute vor Ort (Notfall-Übersicht)
            </button>
            <button className="action-btn" onClick={() => navigate('/analytics')} data-testid="quick-analytics">
              Auslastungs­analyse öffnen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
