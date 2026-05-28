import React, { createContext, useContext, useState, useEffect } from 'react';
import { initialBookings } from '../data/mockData';

const BookingContext = createContext();

export function useBookings() {
  return useContext(BookingContext);
}

export function BookingProvider({ children }) {
  // Load bookings from local storage or use initialBookings
  const [bookings, setBookings] = useState(() => {
    const saved = localStorage.getItem('bfj_bookings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse bookings from local storage', e);
      }
    }
    return initialBookings;
  });

  // Save bookings to local storage whenever they change
  useEffect(() => {
    localStorage.setItem('bfj_bookings', JSON.stringify(bookings));
  }, [bookings]);

  // Book a single resource (desk or parking)
  const bookResource = (resourceId, resourceType, date, userId = 'u1', isAnonymous = false) => {
    const newBooking = {
      id: `b_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      resourceId,
      resourceType, // 'desk', 'parking', 'room'
      userId,
      date, // ISO string 'yyyy-MM-dd'
      isAnonymous
    };
    
    setBookings(prev => [...prev, newBooking]);
  };

  // Remove a booking by resourceId and date
  const cancelBooking = (resourceId, date) => {
    setBookings(prev => prev.filter(b => !(b.resourceId === resourceId && b.date === date)));
  };

  // Add multiple bookings (e.g. for rooms which have slots)
  // For rooms, we use `resourceId` = `room-id_slot`
  const bookRoomSlot = (roomId, dateStr, slot, userId = 'u1') => {
    const fullId = `${roomId}_${slot}`;
    bookResource(fullId, 'room', dateStr, userId, false);
  };

  const cancelRoomSlot = (roomId, dateStr, slot) => {
    const fullId = `${roomId}_${slot}`;
    cancelBooking(fullId, dateStr);
  };

  const isBooked = (resourceId, date) => {
    return bookings.some(b => b.resourceId === resourceId && b.date === date);
  };
  
  const getBookingsByDateAndType = (date, type) => {
    return bookings.filter(b => b.date === date && b.resourceType === type);
  };

  return (
    <BookingContext.Provider value={{ 
      bookings, 
      bookResource, 
      cancelBooking, 
      bookRoomSlot,
      cancelRoomSlot,
      isBooked,
      getBookingsByDateAndType
    }}>
      {children}
    </BookingContext.Provider>
  );
}
