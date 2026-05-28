import React from 'react';
import { useNavigate } from 'react-router-dom';
import { desks, rooms, parkings, systemStats } from '../data/mockData';
import { useBookings } from '../context/BookingContext';
import { format, isToday, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { Monitor, Calendar, Car } from 'lucide-react';
import './Dashboard.css';

export function Dashboard() {
  const { bookings } = useBookings();
  const navigate = useNavigate();
  const todayBookings = bookings.filter(b => isToday(parseISO(b.date)));

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Übersicht</h1>
        <p className="page-subtitle">Willkommen zurück! Hier ist Ihre aktuelle Buchungsübersicht.</p>
      </div>
      
      <div className="dashboard-grid">
        <div className="card stat-card glass">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 113, 227, 0.1)', color: 'var(--accent-color)' }}>
            <Monitor size={24} />
          </div>
          <div className="stat-info">
            <h3>Arbeitsplätze</h3>
            <p className="stat-value">{systemStats.totalDesks - bookings.filter(b => isToday(parseISO(b.date)) && b.resourceType === 'desk').length} / {systemStats.totalDesks} frei (heute)</p>
          </div>
        </div>
        
        <div className="card stat-card glass">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(52, 199, 89, 0.1)', color: 'var(--success)' }}>
            <Calendar size={24} />
          </div>
          <div className="stat-info">
            <h3>Besprechungsräume</h3>
            <p className="stat-value">Verteilt auf {systemStats.properties} Gebäude</p>
          </div>
        </div>
        
        <div className="card stat-card glass">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(255, 159, 10, 0.1)', color: 'var(--warning)' }}>
            <Car size={24} />
          </div>
          <div className="stat-info">
            <h3>Parkplätze</h3>
            <p className="stat-value">{systemStats.totalParkings - bookings.filter(b => isToday(parseISO(b.date)) && b.resourceType === 'parking').length} / {systemStats.totalParkings} frei (heute)</p>
          </div>
        </div>
      </div>
      
      <div className="dashboard-content">
        <div className="card main-card">
          <h2 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Ihre heutigen Buchungen</h2>
          {todayBookings.length > 0 ? (
            <div className="booking-list">
              {todayBookings.map(booking => {
                let icon = <Monitor size={20} />;
                let name = '';
                let route = '/';
                
                if (booking.resourceType === 'desk') {
                  name = desks.find(d => d.id === booking.resourceId)?.name;
                  icon = <Monitor size={20} />;
                  route = '/desks';
                } else if (booking.resourceType === 'parking') {
                  name = parkings.find(p => p.id === booking.resourceId)?.name;
                  icon = <Car size={20} />;
                  route = '/parking';
                } else if (booking.resourceType === 'room') {
                  const roomId = booking.resourceId.split('_')[0];
                  const slot = booking.resourceId.split('_')[1];
                  const roomName = rooms.find(r => r.id === roomId)?.name;
                  name = roomName ? `${roomName} (${slot})` : 'Unbekannter Raum';
                  icon = <Calendar size={20} />;
                  route = '/rooms';
                }
                
                return (
                  <div key={booking.id} className="booking-item">
                    <div className="booking-icon">{icon}</div>
                    <div className="booking-details">
                      <h4>{name || 'Ressource (nicht gefunden)'}</h4>
                      <p>{format(parseISO(booking.date), 'dd. MMMM yyyy', { locale: de })}</p>
                    </div>
                    <div className="booking-actions">
                      <button 
                        className="btn-outline"
                        onClick={() => navigate(route)}
                      >
                        Anzeigen
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <p>Sie haben heute keine aktiven Buchungen.</p>
              <button className="btn-primary" style={{ marginTop: '16px' }} onClick={() => navigate('/desks')}>Jetzt buchen</button>
            </div>
          )}
        </div>
        
        <div className="card side-card">
          <h2 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Schnellzugriff</h2>
          <div className="quick-actions">
            <button className="action-btn" onClick={() => navigate('/desks')}>
              <Monitor size={20} /> Arbeitsplatz buchen
            </button>
            <button className="action-btn" onClick={() => navigate('/rooms')}>
              <Calendar size={20} /> Raum buchen
            </button>
            <button className="action-btn" onClick={() => navigate('/parking')}>
              <Car size={20} /> Parkplatz buchen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
