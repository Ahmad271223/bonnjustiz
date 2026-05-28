import React, { useState } from 'react';
import { desks, liegenschaften, floors } from '../data/mockData';
import { useBookings } from '../context/BookingContext';
import { Search, Filter, Monitor, Star, User, EyeOff } from 'lucide-react';
import './DeskBooking.css';

export function DeskBooking() {
  const { isBooked, bookResource } = useBookings();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('EG');
  const [selectedLiegenschaft, setSelectedLiegenschaft] = useState('Hauptgebäude');
  const [selectedDesk, setSelectedDesk] = useState(null);
  const [isSuccessfullyBooked, setIsSuccessfullyBooked] = useState(false);
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().split('T')[0]);
  
  const filteredDesks = desks.filter(desk => {
    const matchesSearch = desk.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFloor = selectedFloor === 'Alle' || desk.floor === selectedFloor;
    const matchesLiegenschaft = desk.liegenschaft === selectedLiegenschaft;
    return matchesSearch && matchesFloor && matchesLiegenschaft;
  });

  return (
    <div className="page-container flex-col" style={{ height: '100%' }}>
      <div className="page-header">
        <h1 className="page-title">Arbeitsplätze</h1>
        <p className="page-subtitle">Finden und buchen Sie den passenden Schreibtisch.</p>
      </div>
      
      <div className="booking-toolbar card glass">
        <div className="search-bar">
          <Search size={20} color="var(--text-secondary)" />
          <input 
            type="text" 
            placeholder="Nach Arbeitsplatz suchen..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
            
            <div className="filter-group">
              <Filter size={18} color="var(--text-secondary)" />
              <div className="filter-options">
                {liegenschaften.map(l => (
                  <button 
                    key={l}
                    className={`filter-btn ${selectedLiegenschaft === l ? 'active' : ''}`}
                    onClick={() => setSelectedLiegenschaft(l)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-group">
              <Filter size={18} color="var(--text-secondary)" />
              <div className="filter-options">
                <button 
                  className={`filter-btn ${selectedFloor === 'Alle' ? 'active' : ''}`}
                  onClick={() => setSelectedFloor('Alle')}
                >
                  Alle Etagen
                </button>
                {floors.map(floor => (
                  <button 
                    key={floor}
                    className={`filter-btn ${selectedFloor === floor ? 'active' : ''}`}
                    onClick={() => setSelectedFloor(floor)}
                  >
                    {floor}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
      <div className="desk-workspace">
          <div className="desk-map card glass">
            <div className="map-header">
              <h3>Raumplan: {selectedLiegenschaft} {selectedFloor !== 'Alle' ? `(${selectedFloor})` : ''}</h3>
            </div>
            
            {selectedFloor === 'Alle' ? (
              // Gruppierte Ansicht, wenn "Alle" ausgewählt ist
              <div className="floors-container" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                {floors.map(floor => {
                  const desksInFloor = filteredDesks.filter(d => d.floor === floor);
                  if (desksInFloor.length === 0) return null;
                  
                  return (
                    <div key={floor} className="floor-section">
                      <h4 style={{ marginBottom: '16px', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>Etage: {floor}</h4>
                      <div className="desk-grid">
                        {desksInFloor.map(desk => {
                          const booked = isBooked(desk.id, bookingDate);
                          return (
                            <button 
                              key={desk.id} 
                              className={`desk-item ${!booked ? 'available' : 'booked'} ${selectedDesk?.id === desk.id ? 'selected' : ''}`}
                              onClick={() => {
                                if (!booked) {
                                  setSelectedDesk(desk);
                                  setIsSuccessfullyBooked(false);
                                }
                              }}
                            >
                              <Monitor size={24} />
                              <span className="desk-name">{desk.name}</span>
                              {desk.type === 'Führungskraft' && <Star size={12} className="desk-badge" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              // Normale Grid-Ansicht für eine einzelne Etage
              <div className="desk-grid">
                {filteredDesks.map(desk => {
                  const booked = isBooked(desk.id, bookingDate);
                  return (
                    <button 
                      key={desk.id} 
                      className={`desk-item ${!booked ? 'available' : 'booked'} ${selectedDesk?.id === desk.id ? 'selected' : ''}`}
                      onClick={() => {
                        if (!booked) {
                          setSelectedDesk(desk);
                          setIsSuccessfullyBooked(false);
                        }
                      }}
                    >
                      <Monitor size={24} />
                      <span className="desk-name">{desk.name}</span>
                      {desk.type === 'Führungskraft' && <Star size={12} className="desk-badge" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        {selectedDesk ? (
          <div className="desk-sidebar card glass">
            <div className="sidebar-header">
              <h2>{selectedDesk.name}</h2>
              <span className={`status-badge ${!isBooked(selectedDesk.id, bookingDate) ? 'available' : 'booked'}`}>
                {!isBooked(selectedDesk.id, bookingDate) ? 'Verfügbar' : 'Belegt'}
              </span>
            </div>
            
            <div className="sidebar-section">
              <h4>Details</h4>
              <p>Etage: {selectedDesk.floor}</p>
              <p>Bereich: {selectedDesk.section}</p>
              <p>Typ: {selectedDesk.type}</p>
            </div>
            
            <div className="sidebar-section">
              <h4>Ausstattung</h4>
              <ul className="equipment-list">
                {selectedDesk.equipment.map((eq, i) => (
                  <li key={i}>{eq}</li>
                ))}
              </ul>
            </div>
            
            <div className="booking-form">
              <h4>Buchungsoptionen</h4>
              
              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Datum</label>
                <input 
                  type="date" 
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </div>
              
              <div className="form-options">
                <label className="checkbox-label">
                  <input type="checkbox" />
                  <EyeOff size={16} /> Anonym buchen
                </label>
                
                <label className="checkbox-label">
                  <input type="checkbox" />
                  <User size={16} /> Für Kollegen buchen
                </label>
              </div>
              
              <button 
                className="btn-primary full-width" 
                style={{ marginTop: '24px' }}
                onClick={() => {
                  bookResource(selectedDesk.id, 'desk', bookingDate);
                  setIsSuccessfullyBooked(true);
                  setTimeout(() => {
                    setSelectedDesk(null);
                    setIsSuccessfullyBooked(false);
                  }, 3000);
                }}
              >
                {isSuccessfullyBooked ? 'Erfolgreich gebucht!' : 'Jetzt buchen'}
              </button>
              
              <div className="qr-code-placeholder" style={{ marginTop: '24px', textAlign: 'center' }}>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Oder vor Ort buchen:</p>
                <div style={{ width: '120px', height: '120px', backgroundColor: '#e5e5ea', margin: '8px auto', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8e8e93' }}>
                  QR-Code
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="desk-sidebar card glass empty-selection">
            <Monitor size={48} color="var(--border-color)" />
            <p>Wählen Sie einen Arbeitsplatz auf dem Plan aus, um Details zu sehen und zu buchen.</p>
          </div>
        )}
      </div>
    </div>
  );
}
