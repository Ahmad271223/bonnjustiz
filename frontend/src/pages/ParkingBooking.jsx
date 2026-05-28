import React, { useEffect, useMemo, useState } from 'react';
import { Car, Search, Filter, Star, Zap, Accessibility } from 'lucide-react';
import { API, formatApiError, BACKEND_URL } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './DeskBooking.css';

export function ParkingBooking() {
  const { user } = useAuth();
  const { show } = useToast();
  const [properties, setProperties] = useState([]);
  const [parkings, setParkings] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState('');
  const [filterType, setFilterType] = useState('Alle');
  const [search, setSearch] = useState('');
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [p, fav] = await Promise.all([API.get('/properties'), API.get('/favorites')]);
        setProperties(p.data);
        setFavorites(fav.data);
        if (p.data.length) setSelectedProperty(p.data[0].id);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, []);

  useEffect(() => {
    if (!selectedProperty) return;
    (async () => {
      try {
        const r = await API.get('/parkings', { params: { property_id: selectedProperty } });
        setParkings(r.data);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, [selectedProperty]);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await API.get('/bookings', { params: { date: bookingDate, resource_type: 'parking' } });
        setBookings(data);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, [bookingDate]);

  const bookedSet = useMemo(() => new Set(bookings.map(b => b.resource_id)), [bookings]);
  const isFavorite = (id) => favorites.some(f => f.resource_id === id && f.resource_type === 'parking');

  const visible = useMemo(() => parkings.filter(p => {
    if (filterType !== 'Alle' && p.type !== filterType) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [parkings, filterType, search]);

  const book = async () => {
    try {
      await API.post('/bookings', {
        resource_id: selected.id,
        resource_type: 'parking',
        date: bookingDate,
        is_anonymous: false,
      });
      show('Parkplatz erfolgreich reserviert', 'success');
      const { data } = await API.get('/bookings', { params: { date: bookingDate, resource_type: 'parking' } });
      setBookings(data);
      setSelected(null);
    } catch (e) { show(formatApiError(e), 'error'); }
  };

  const toggleFavorite = async () => {
    if (!selected) return;
    const existing = favorites.find(f => f.resource_id === selected.id && f.resource_type === 'parking');
    try {
      if (existing) await API.delete(`/favorites/${existing.id}`);
      else await API.post('/favorites', { resource_id: selected.id, resource_type: 'parking' });
      const { data } = await API.get('/favorites');
      setFavorites(data);
    } catch (e) { show(formatApiError(e), 'error'); }
  };

  const selectedBooked = selected ? bookedSet.has(selected.id) : false;

  return (
    <div className="page-container" data-testid="parking-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Parkplatzbuchung</span>
        <h1 className="page-title">Parkplätze</h1>
        <p className="page-subtitle">Standard-, Elektro- und barrierefreie Stellplätze in den Liegenschaften.</p>
      </div>

      <div className="booking-toolbar">
        <div className="search-bar">
          <Search size={18} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Parkplatz suchen…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="parking-search-input"
          />
        </div>

        <div className="filter-group">
          <select
            value={selectedProperty}
            onChange={(e) => setSelectedProperty(e.target.value)}
            className="filter-select"
            data-testid="parking-property-select"
          >
            {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div className="filter-options" data-testid="parking-type-filter">
          {['Alle', 'Standard', 'Elektro', 'Barrierefrei'].map(t => (
            <button
              key={t}
              className={`filter-btn ${filterType === t ? 'active' : ''}`}
              onClick={() => setFilterType(t)}
              data-testid={`parking-type-${t}`}
            >{t}</button>
          ))}
        </div>

        <input
          type="date"
          value={bookingDate}
          onChange={(e) => setBookingDate(e.target.value)}
          style={{ width: 'auto', minWidth: 150 }}
          data-testid="parking-date-input"
        />
      </div>

      <div className="desk-workspace">
        <div className="desk-map" data-testid="parking-map">
          <div className="map-header">
            <h3>Übersichtsplan</h3>
            <span className="muted small">{visible.length} Parkplätze</span>
          </div>
          <div className="desk-grid">
            {visible.map(p => {
              const booked = bookedSet.has(p.id);
              return (
                <button
                  key={p.id}
                  className={`desk-item ${booked ? 'booked' : ''} ${selected?.id === p.id ? 'selected' : ''} ${isFavorite(p.id) ? 'favorite' : ''}`}
                  onClick={() => setSelected(p)}
                  data-testid={`parking-${p.id}`}
                >
                  <Car size={20} />
                  <span className="desk-name">{p.name}</span>
                  {p.type === 'Elektro' && <Zap size={12} className="desk-badge" />}
                  {p.type === 'Barrierefrei' && <Accessibility size={12} className="desk-badge" style={{ color: 'var(--accent-color)' }} />}
                </button>
              );
            })}
          </div>
        </div>

        {selected ? (
          <div className="desk-sidebar" data-testid="parking-detail">
            <div className="sidebar-header">
              <div>
                <h2>{selected.name}</h2>
                <p className="muted small">Typ: {selected.type}</p>
              </div>
              <div className="flex-col items-center gap-2">
                <span className={`status-badge ${selectedBooked ? 'booked' : 'available'}`}>
                  {selectedBooked ? 'Belegt' : 'Verfügbar'}
                </span>
                <button className="icon-btn" onClick={toggleFavorite} title="Favorit" data-testid="parking-favorite-button">
                  <Star size={18} fill={isFavorite(selected.id) ? 'var(--gold)' : 'none'} color={isFavorite(selected.id) ? 'var(--gold)' : 'currentColor'} />
                </button>
              </div>
            </div>

            <div className="sidebar-section">
              <h4>Ausstattung</h4>
              <ul className="equipment-list">
                {selected.type === 'Elektro' && <li>Ladesäule vorhanden</li>}
                {selected.type === 'Barrierefrei' && <li>Barrierefreier Zugang</li>}
                {selected.type === 'Standard' && <li>Standard-Stellplatz</li>}
              </ul>
            </div>

            <div className="booking-form">
              <h4>Buchungsoptionen</h4>
              <div className="form-group">
                <label>Datum</label>
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  data-testid="parking-sidebar-date"
                />
              </div>

              {!selectedBooked && (
                <button className="btn-primary full-width" style={{ marginTop: 10 }} onClick={book} data-testid="parking-book-button">
                  Parkplatz buchen
                </button>
              )}

              <div className="qr-card">
                <img
                  src={`${BACKEND_URL}/api/qr/parking/${selected.id}?token=${localStorage.getItem('bfj_token')}`}
                  alt="QR Code"
                  data-testid="parking-qr-image"
                />
                <div className="small muted" style={{ marginTop: 8 }}>QR-Code für Spontanbuchung</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="desk-sidebar empty-selection" data-testid="parking-empty-detail">
            <Car size={42} color="var(--border-strong)" />
            <p>Wählen Sie einen Parkplatz aus, um Details zu sehen und zu buchen.</p>
          </div>
        )}
      </div>
    </div>
  );
}
