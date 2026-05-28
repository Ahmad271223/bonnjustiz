import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { startOfWeek, addWeeks, subWeeks, addDays, format, getISOWeek, getYear } from 'date-fns';
import { de } from 'date-fns/locale';
import { rooms } from '../data/mockData';
import { useBookings } from '../context/BookingContext';
import './RoomBooking.css';

const timeSlots = [
  '09 – 10', '10 – 11', '11 – 12', '12 – 13', '13 – 14', '14 – 15', '15 – 16', '16 – 17', '17 – 18', '18 – 19', '19 – 20'
];

const dayNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function RoomBooking() {
  const { bookings, bookRoomSlot, cancelRoomSlot, isBooked } = useBookings();
  // Start der aktuellen Woche (immer Montag)
  const [currentDate, setCurrentDate] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));

  // Berechne die 7 Tage der aktuell ausgewählten Woche
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(currentDate, i);
    return {
      dateObj: d,
      name: dayNames[i],
      dateStr: format(d, 'dd.MM.'),
      fullDateStr: format(d, 'yyyy-MM-dd')
    };
  });

  const currentWeek = getISOWeek(currentDate);
  const currentYear = getYear(currentDate);

  const handlePrevWeek = () => setCurrentDate(prev => subWeeks(prev, 1));
  const handleNextWeek = () => setCurrentDate(prev => addWeeks(prev, 1));

  const handleCellClick = (roomId, fullDateStr, slot, isWeekend) => {
    // Wochenenden ignorieren
    if (isWeekend) return;

    const fullId = `${roomId}_${slot}`;
    const isCurrentlyBooked = isBooked(fullId, fullDateStr);

    if (!isCurrentlyBooked) {
      // Prüfen, ob das 3-Stunden-Limit für diesen Tag über alle Räume hinweg erreicht ist
      let totalBookedToday = 0;
      bookings.forEach(b => {
        if (b.resourceType === 'room' && b.date === fullDateStr) {
          totalBookedToday++;
        }
      });

      if (totalBookedToday >= 3) {
        alert('Limit erreicht: Sie dürfen maximal 3 Stunden pro Tag einen Raum buchen.');
        return;
      }

      bookRoomSlot(roomId, fullDateStr, slot);
    } else {
      // Buchung stornieren
      cancelRoomSlot(roomId, fullDateStr, slot);
    }
  };

  return (
    <div className="page-container" style={{ maxWidth: '1000px' }}>
      <div className="room-booking-container">
        
        <div className="calendar-legend" style={{ position: 'sticky', top: '72px', backgroundColor: 'var(--bg-color)', zIndex: 10, padding: '16px 0', borderBottom: '1px solid var(--border-color)' }}>
          <div className="legend-item status-unavailable">Nicht verfügbar</div>
          <div className="legend-item status-booked-other">Fremde Buchung</div>
          <div className="legend-item status-booked-self">Eigene Buchung</div>
          <div className="legend-item status-available">Verfügbar</div>
          <div className="legend-item status-no-booking">Wochenende (ohne Buchung)</div>
        </div>

        <div className="week-navigation" style={{ marginTop: '24px' }}>
          <ChevronLeft className="nav-arrow" size={24} onClick={handlePrevWeek} />
          <span>Kalenderwoche {currentWeek}/{currentYear}</span>
          <ChevronRight className="nav-arrow" size={24} onClick={handleNextWeek} />
        </div>

        {rooms.map(room => (
          <div key={room.id} className="room-section">
            <h2 className="room-title">{room.name}</h2>
            
            <div className="calendar-grid">
              {/* Header Row */}
              {weekDays.map(day => (
                <div key={day.fullDateStr} className="grid-header">
                  {day.name} {day.dateStr}
                </div>
              ))}

              {/* Grid Rows */}
              {timeSlots.map((slot) => (
                <div key={slot} className="calendar-row">
                  {weekDays.map((day, dayIdx) => {
                    const isWeekend = dayIdx >= 5;
                    const fullId = `${room.id}_${slot}`;
                    let status = 'available';
                    if (isWeekend) {
                      status = 'no-booking';
                    } else if (isBooked(fullId, day.fullDateStr)) {
                      status = 'booked-self';
                    }

                    return (
                      <div 
                        key={`${fullId}-${day.fullDateStr}`} 
                        className={`grid-cell status-${status}`}
                        onClick={() => handleCellClick(room.id, day.fullDateStr, slot, isWeekend)}
                        title={isWeekend ? 'Wer zuerst kommt, mahlt zuerst' : ''}
                      >
                        {isWeekend ? 'Frei' : slot}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        ))}

      </div>
    </div>
  );
}
