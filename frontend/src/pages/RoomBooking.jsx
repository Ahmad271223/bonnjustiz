import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Users, Tv } from 'lucide-react';
import { startOfWeek, addDays, addWeeks, subWeeks, format, getISOWeek, getYear } from 'date-fns';
import { de } from 'date-fns/locale';
import { API, formatApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './RoomBooking.css';

const TIME_SLOTS = [
  '09-10', '10-11', '11-12', '12-13', '13-14',
  '14-15', '15-16', '16-17', '17-18',
];

export function RoomBooking() {
  const { user } = useAuth();
  const { show } = useToast();
  const [properties, setProperties] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState('');
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));

  useEffect(() => {
    (async () => {
      try {
        const p = await API.get('/properties');
        setProperties(p.data);
        if (p.data.length) setSelectedProperty(p.data[0].id);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, []);

  useEffect(() => {
    if (!selectedProperty) return;
    (async () => {
      try {
        const r = await API.get('/rooms', { params: { property_id: selectedProperty } });
        setRooms(r.data);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, [selectedProperty]);

  const weekDays = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
  [weekStart]);

  // Load room bookings for the visible week
  useEffect(() => {
    (async () => {
      try {
        const allBookings = [];
        for (const day of weekDays) {
          const ds = format(day, 'yyyy-MM-dd');
          const { data } = await API.get('/bookings', { params: { date: ds, resource_type: 'room' } });
          allBookings.push(...data);
        }
        setBookings(allBookings);
      } catch (e) { show(formatApiError(e), 'error'); }
    })();
  }, [weekStart]);

  const lookupBooking = (roomId, dateStr, slot) =>
    bookings.find(b => b.resource_id === roomId && b.date === dateStr && b.time_slot === slot);

  const toggleSlot = async (room, dateStr, slot, isWeekend) => {
    if (isWeekend) return;
    const existing = lookupBooking(room.id, dateStr, slot);
    try {
      if (existing) {
        if (existing.user_id !== user.id && user.role !== 'admin') {
          show('Diese Slot-Buchung gehört einer anderen Person', 'error');
          return;
        }
        await API.delete(`/bookings/${existing.id}`);
        show('Slot storniert', 'success');
      } else {
        await API.post('/bookings', {
          resource_id: room.id,
          resource_type: 'room',
          date: dateStr,
          time_slot: slot,
          is_anonymous: false,
        });
        show('Konferenzraum gebucht', 'success');
      }
      // refresh
      const ds = dateStr;
      const { data } = await API.get('/bookings', { params: { date: ds, resource_type: 'room' } });
      setBookings(prev => [...prev.filter(b => b.date !== ds), ...data]);
    } catch (e) {
      show(formatApiError(e), 'error');
    }
  };

  return (
    <div className="page-container" data-testid="room-booking-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Besprechungsräume</span>
        <h1 className="page-title">Konferenzraum­buchung</h1>
        <p className="page-subtitle">Wochenplan mit Stunden-Slots — Klick zum Buchen, erneuter Klick zum Stornieren.</p>
      </div>

      <div className="booking-toolbar">
        <div className="filter-group">
          <select
            value={selectedProperty}
            onChange={(e) => setSelectedProperty(e.target.value)}
            className="filter-select"
            data-testid="room-property-select"
          >
            {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div style={{ flex: 1 }} />
        <div className="week-nav" style={{ margin: 0 }}>
          <button onClick={() => setWeekStart(prev => subWeeks(prev, 1))} data-testid="prev-week-button">
            <ChevronLeft size={18} />
          </button>
          <span>KW {getISOWeek(weekStart)}/{getYear(weekStart)}</span>
          <button onClick={() => setWeekStart(prev => addWeeks(prev, 1))} data-testid="next-week-button">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="legend">
        <div className="legend-item"><span className="legend-swatch" style={{ background: 'var(--bg-soft)' }} /> Verfügbar</div>
        <div className="legend-item"><span className="legend-swatch" style={{ background: 'var(--success-soft)' }} /> Eigene Buchung</div>
        <div className="legend-item"><span className="legend-swatch" style={{ background: 'var(--danger-soft)' }} /> Fremde Buchung</div>
        <div className="legend-item"><span className="legend-swatch" style={{ background: 'transparent', borderStyle: 'dashed' }} /> Wochenende</div>
      </div>

      {rooms.length === 0 ? (
        <div className="empty-state">Keine Räume in dieser Liegenschaft.</div>
      ) : rooms.map(room => (
        <div key={room.id} className="room-card" data-testid={`room-card-${room.id}`}>
          <div className="room-card-header">
            <h3>{room.name}</h3>
            <div className="room-meta">
              <span><Users size={12} style={{ verticalAlign: 'middle' }} /> {room.capacity} Pers.</span>
              <span><Tv size={12} style={{ verticalAlign: 'middle' }} /> {room.equipment?.join(', ')}</span>
            </div>
          </div>

          <div className="room-grid">
            <div className="room-grid-header"></div>
            {weekDays.map(d => (
              <div key={d.toISOString()} className="room-grid-header">
                {format(d, 'EEE', { locale: de })} {format(d, 'd.M.')}
              </div>
            ))}

            {TIME_SLOTS.map(slot => (
              <React.Fragment key={slot}>
                <div className="time-label">{slot}</div>
                {weekDays.map((d, idx) => {
                  const isWeekend = idx >= 5;
                  const dateStr = format(d, 'yyyy-MM-dd');
                  const booking = lookupBooking(room.id, dateStr, slot);
                  let cls = 'room-slot';
                  let label = '';
                  if (isWeekend) { cls += ' weekend'; label = '—'; }
                  else if (booking) {
                    if (booking.user_id === user.id) { cls += ' booked-self'; label = 'Sie'; }
                    else { cls += ' booked-other'; label = booking.user_name?.split(' ')[0] || 'Belegt'; }
                  }
                  return (
                    <div
                      key={`${dateStr}-${slot}`}
                      className={cls}
                      onClick={() => toggleSlot(room, dateStr, slot, isWeekend)}
                      data-testid={`room-slot-${room.id}-${dateStr}-${slot}`}
                    >
                      {label}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
