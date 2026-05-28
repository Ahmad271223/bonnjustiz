import React, { useEffect, useMemo, useState } from 'react';
import { Search, Filter, Monitor, Star, EyeOff, QrCode, Users, Clock } from 'lucide-react';
import { API, formatApiError, BACKEND_URL } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './DeskBooking.css';

export function DeskBooking() {
  const { user } = useAuth();
  const { show } = useToast();
  const [properties, setProperties] = useState([]);
  const [floors, setFloors] = useState([]);
  const [desks, setDesks] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [delegations, setDelegations] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('');
  const [search, setSearch] = useState('');
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedDesk, setSelectedDesk] = useState(null);
  const [anonymous, setAnonymous] = useState(false);
  const [onBehalfOf, setOnBehalfOf] = useState('');
  const [qrUrl, setQrUrl] = useState(null);
  const [waitlistLoading, setWaitlistLoading] = useState(false);

  // Load reference data
  useEffect(() => {
    (async () => {
      try {
        const [p, f, fav, del] = await Promise.all([
          API.get('/properties'),
          API.get('/floors'),
          API.get('/favorites'),
          API.get('/delegations'),
        ]);
        setProperties(p.data);
        setFloors(f.data);
        setFavorites(fav.data);
        setDelegations(del.data);
        if (p.data.length) setSelectedProperty(p.data[0].id);
      } catch (e) {
        show(formatApiError(e), 'error');
      }
    })();
  }, []);

  // Load desks when property changes
  useEffect(() => {
    if (!selectedProperty) return;
    (async () => {
      try {
        const { data } = await API.get('/desks', { params: { property_id: selectedProperty } });
        setDesks(data);
        const propertyFloors = floors.filter(f => f.property_id === selectedProperty);
        if (propertyFloors.length && !propertyFloors.find(f => f.id === selectedFloor)) {
          setSelectedFloor(propertyFloors[0].id);
        }
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, [selectedProperty, floors]);

  // Load bookings for date
  useEffect(() => {
    (async () => {
      try {
        const { data } = await API.get('/bookings', { params: { date: bookingDate, resource_type: 'desk' } });
        setBookings(data);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, [bookingDate]);

  const floorOptions = useMemo(
    () => floors.filter(f => f.property_id === selectedProperty),
    [floors, selectedProperty]
  );

  const visibleDesks = useMemo(() => {
    return desks.filter(d => {
      if (selectedFloor && d.floor_id !== selectedFloor) return false;
      if (search && !d.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [desks, selectedFloor, search]);

  const bookedSet = useMemo(() => new Set(bookings.map(b => b.resource_id)), [bookings]);
  const isFavorite = (deskId) => favorites.some(f => f.resource_id === deskId && f.resource_type === 'desk');

  const selectDesk = async (desk) => {
    setSelectedDesk(desk);
    setQrUrl(`${BACKEND_URL}/api/qr/desk/${desk.id}`);
  };

  const book = async () => {
    try {
      await API.post('/bookings', {
        resource_id: selectedDesk.id,
        resource_type: 'desk',
        date: bookingDate,
        is_anonymous: anonymous,
        on_behalf_of: onBehalfOf || null,
      });
      show('Arbeitsplatz erfolgreich gebucht', 'success');
      // refresh
      const { data } = await API.get('/bookings', { params: { date: bookingDate, resource_type: 'desk' } });
      setBookings(data);
      setSelectedDesk(null);
    } catch (e) {
      show(formatApiError(e), 'error');
    }
  };

  const toggleFavorite = async () => {
    if (!selectedDesk) return;
    const existing = favorites.find(f => f.resource_id === selectedDesk.id && f.resource_type === 'desk');
    try {
      if (existing) {
        await API.delete(`/favorites/${existing.id}`);
      } else {
        await API.post('/favorites', { resource_id: selectedDesk.id, resource_type: 'desk' });
      }
      const { data } = await API.get('/favorites');
      setFavorites(data);
    } catch (e) { show(formatApiError(e), 'error'); }
  };

  const joinWaitlist = async () => {
    if (!selectedDesk) return;
    setWaitlistLoading(true);
    try {
      await API.post('/waitlist', {
        resource_id: selectedDesk.id,
        resource_type: 'desk',
        date: bookingDate,
      });
      show('Auf Warteliste eingetragen', 'success');
    } catch (e) {
      show(formatApiError(e), 'error');
    } finally {
      setWaitlistLoading(false);
    }
  };

  const isSelectedBooked = selectedDesk ? bookedSet.has(selectedDesk.id) : false;
  const selectedBookingInfo = selectedDesk
    ? bookings.find(b => b.resource_id === selectedDesk.id)
    : null;

  return (
    <div className="page-container" data-testid="desk-booking-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Arbeitsplatzbuchung</span>
        <h1 className="page-title">Arbeitsplätze</h1>
        <p className="page-subtitle">Wählen Sie eine Liegenschaft, eine Etage und einen Arbeitsplatz.</p>
      </div>

      <div className="booking-toolbar" data-testid="desk-toolbar">
        <div className="search-bar">
          <Search size={18} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Arbeitsplatz oder Ausstattung suchen…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="desk-search-input"
          />
        </div>

        <div className="filter-group">
          <Filter size={16} color="var(--text-muted)" />
          <select
            value={selectedProperty}
            onChange={(e) => setSelectedProperty(e.target.value)}
            className="filter-select"
            data-testid="property-select"
          >
            {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div className="filter-options" data-testid="floor-filter">
          {floorOptions.map(f => (
            <button
              key={f.id}
              className={`filter-btn ${selectedFloor === f.id ? 'active' : ''}`}
              onClick={() => setSelectedFloor(f.id)}
              data-testid={`floor-btn-${f.id}`}
            >
              {f.name}
            </button>
          ))}
        </div>

        <div className="filter-group">
          <input
            type="date"
            value={bookingDate}
            onChange={(e) => setBookingDate(e.target.value)}
            data-testid="desk-date-input"
            style={{ minWidth: 150 }}
          />
        </div>
      </div>

      <div className="desk-workspace">
        <div className="desk-map" data-testid="desk-map">
          <div className="map-header">
            <h3>
              Raumplan: {properties.find(p => p.id === selectedProperty)?.name} ·{' '}
              {floorOptions.find(f => f.id === selectedFloor)?.name || '—'}
            </h3>
            <span className="muted small">{visibleDesks.length} Arbeitsplätze</span>
          </div>

          {visibleDesks.length === 0 ? (
            <div className="empty-state" style={{ margin: 0 }}>
              <p>Keine Arbeitsplätze für die gewählten Filter.</p>
            </div>
          ) : (
            <div className="desk-grid">
              {visibleDesks.map(desk => {
                const booked = bookedSet.has(desk.id);
                return (
                  <button
                    key={desk.id}
                    className={`desk-item ${booked ? 'booked' : ''} ${selectedDesk?.id === desk.id ? 'selected' : ''} ${isFavorite(desk.id) ? 'favorite' : ''}`}
                    onClick={() => selectDesk(desk)}
                    data-testid={`desk-${desk.id}`}
                  >
                    <Monitor size={20} />
                    <span className="desk-name">{desk.name}</span>
                    {desk.type === 'Führungskraft' && <Star size={12} className="desk-badge" fill="var(--gold)" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {selectedDesk ? (
          <div className="desk-sidebar" data-testid="desk-detail">
            <div className="sidebar-header">
              <div>
                <h2>{selectedDesk.name}</h2>
                <p className="muted small">Typ: {selectedDesk.type}</p>
              </div>
              <div className="flex-col items-center gap-2">
                <span className={`status-badge ${isSelectedBooked ? 'booked' : 'available'}`}>
                  {isSelectedBooked ? 'Belegt' : 'Verfügbar'}
                </span>
                <button
                  className="icon-btn"
                  onClick={toggleFavorite}
                  title={isFavorite(selectedDesk.id) ? 'Favorit entfernen' : 'Als Favorit markieren'}
                  data-testid="toggle-favorite-button"
                >
                  <Star size={18} fill={isFavorite(selectedDesk.id) ? 'var(--gold)' : 'none'} color={isFavorite(selectedDesk.id) ? 'var(--gold)' : 'currentColor'} />
                </button>
              </div>
            </div>

            <div className="sidebar-section">
              <h4>Ausstattung</h4>
              <ul className="equipment-list">
                {selectedDesk.equipment?.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>

            {isSelectedBooked && selectedBookingInfo && (
              <div className="sidebar-section">
                <h4>Aktuell gebucht von</h4>
                <p>{selectedBookingInfo.user_name || 'Anonym'}</p>
              </div>
            )}

            <div className="booking-form">
              <h4>Buchungsoptionen</h4>
              <div className="form-group">
                <label>Datum</label>
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  data-testid="sidebar-date-input"
                />
              </div>

              <div className="form-options">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={anonymous}
                    onChange={(e) => setAnonymous(e.target.checked)}
                    data-testid="anonymous-checkbox"
                  />
                  <EyeOff size={14} /> Anonym buchen (Name verbergen)
                </label>

                {delegations.length > 0 && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label><Users size={12} style={{ verticalAlign: 'middle' }} /> Im Auftrag für</label>
                    <select value={onBehalfOf} onChange={(e) => setOnBehalfOf(e.target.value)} data-testid="delegate-select">
                      <option value="">Eigene Buchung</option>
                      {delegations.map(d => (
                        <option key={d.id} value={d.from_user_id}>{d.from_user_name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {!isSelectedBooked ? (
                <button
                  className="btn-primary full-width"
                  style={{ marginTop: 18 }}
                  onClick={book}
                  data-testid="confirm-book-button"
                >
                  Jetzt buchen
                </button>
              ) : (
                <button
                  className="btn-outline full-width"
                  style={{ marginTop: 18 }}
                  onClick={joinWaitlist}
                  disabled={waitlistLoading}
                  data-testid="waitlist-button"
                >
                  <Clock size={14} /> Auf Warteliste setzen
                </button>
              )}

              {qrUrl && (
                <div className="qr-card" data-testid="qr-card">
                  <div className="flex items-center gap-2" style={{ justifyContent: 'center', marginBottom: 8 }}>
                    <QrCode size={14} /><span className="small muted">QR-Code für Spontanbuchung</span>
                  </div>
                  <img src={`${qrUrl}?token=${localStorage.getItem('bfj_token')}`} alt="QR Code" data-testid="qr-image" />
                  <a
                    href={qrUrl + `?token=${localStorage.getItem('bfj_token')}`}
                    download={`qr-${selectedDesk.name}.png`}
                    className="small"
                    style={{ display: 'block', marginTop: 8 }}
                    data-testid="qr-download-link"
                  >
                    Drucken / Herunterladen
                  </a>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="desk-sidebar empty-selection" data-testid="desk-empty-detail">
            <Monitor size={42} color="var(--border-strong)" />
            <p>Wählen Sie einen Arbeitsplatz im Plan aus, um Details zu sehen und zu buchen.</p>
          </div>
        )}
      </div>
    </div>
  );
}
