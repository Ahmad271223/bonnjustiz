import React, { useState } from 'react';
import { parkings, liegenschaften } from '../data/mockData';
import { useBookings } from '../context/BookingContext';
import { Car, Search, Filter, BatteryCharging, Accessibility, Zap } from 'lucide-react';
import './DeskBooking.css';

export function ParkingBooking() {
  const { isBooked, bookResource } = useBookings();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedParking, setSelectedParking] = useState(null);
  const [filterType, setFilterType] = useState('Alle');
  const [selectedLiegenschaft, setSelectedLiegenschaft] = useState('Hauptgebäude');
  const [isSuccessfullyBooked, setIsSuccessfullyBooked] = useState(false);
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().split('T')[0]);
  
  const filteredParkings = parkings.filter(parking => {
    const matchesSearch = parking.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'Alle' || parking.type === filterType;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="page-container flex-col" style={{ height: '100%' }}>
      <div className="page-header">
        <h1 className="page-title">Parkplätze</h1>
        <p className="page-subtitle">Reservieren Sie einen Parkplatz auf dem Gelände.</p>
      </div>
      
      <div className="booking-toolbar card glass">
        <div className="search-bar">
          <Search size={20} color="var(--text-secondary)" />
          <input 
            type="text" 
            placeholder="Nach Parkplatz suchen..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="filters">
          <select 
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="filter-select"
          >
            <option value="Alle">Alle Typen</option>
            <option value="Standard">Standard</option>
            <option value="Elektro">Elektro</option>
            <option value="Barrierefrei">Barrierefrei</option>
          </select>
          <button className="icon-btn" aria-label="Weitere Filter">
            <Filter size={20} />
          </button>
        </div>
      </div>
      
      <div className="desk-workspace">
        <div className="floor-plan card glass">
          <div className="floor-plan-header">
            <h3>Parkplatzplan</h3>
          </div>
          
          <div className="desk-grid">
            {filteredParkings.map(parking => {
              const booked = isBooked(parking.id, bookingDate);
              return (
                <button 
                  key={parking.id} 
                  className={`desk-item ${!booked ? 'available' : 'booked'} ${selectedParking?.id === parking.id ? 'selected' : ''}`}
                  onClick={() => {
                    if (!booked) {
                      setSelectedParking(parking);
                      setIsSuccessfullyBooked(false);
                    }
                  }}
                >
                  <Car size={32} style={{ marginBottom: '8px' }} />
                  <span className="desk-name" style={{ fontSize: '0.9rem' }}>{parking.name}</span>
                  {parking.isElectric && <Zap size={14} className="desk-badge" style={{ color: '#ff9f0a' }} />}
                  {parking.isDisabled && <Accessibility size={14} className="desk-badge" style={{ color: '#0a84ff', right: '28px' }} />}
                </button>
              );
            })}
          </div>
        </div>
        
        {selectedParking ? (
          <div className="desk-sidebar card glass">
            <div className="sidebar-header">
              <h2>{selectedParking.name}</h2>
              <span className={`status-badge ${!isBooked(selectedParking.id, bookingDate) ? 'available' : 'booked'}`}>
                {!isBooked(selectedParking.id, bookingDate) ? 'Verfügbar' : 'Belegt'}
              </span>
            </div>
            
            <div className="sidebar-section">
              <h4>Details</h4>
              <p>Typ: {selectedParking.type}</p>
            </div>
            
            <div className="sidebar-section">
              <h4>Ausstattung</h4>
              <ul className="equipment-list">
                {selectedParking.isElectric && <li>Ladesäule vorhanden</li>}
                {selectedParking.isDisabled && <li>Barrierefreier Zugang</li>}
                {!selectedParking.isElectric && !selectedParking.isDisabled && <li>Standard-Parkplatz</li>}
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
              
              <button 
                className="btn-primary full-width" 
                style={{ marginTop: '24px' }}
                onClick={() => {
                  bookResource(selectedParking.id, 'parking', bookingDate);
                  setIsSuccessfullyBooked(true);
                  setTimeout(() => {
                    setSelectedParking(null);
                    setIsSuccessfullyBooked(false);
                  }, 3000);
                }}
              >
                {isSuccessfullyBooked ? 'Erfolgreich reserviert!' : 'Parkplatz buchen'}
              </button>
            </div>
          </div>
        ) : (
          <div className="desk-sidebar card glass empty-selection">
            <Car size={48} color="var(--border-color)" />
            <p>Wählen Sie einen Parkplatz aus, um Details zu sehen und zu buchen.</p>
          </div>
        )}
      </div>
    </div>
  );
}
