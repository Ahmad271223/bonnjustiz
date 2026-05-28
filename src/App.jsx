import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { Dashboard } from './pages/Dashboard';
import { DeskBooking } from './pages/DeskBooking';
import { RoomBooking } from './pages/RoomBooking';
import { ParkingBooking } from './pages/ParkingBooking';
import { Admin } from './pages/Admin';
import { BookingProvider } from './context/BookingContext';

export default function App() {
  return (
    <BookingProvider>
      <Router>
        <div className="app-layout">
          <Sidebar />
          <div className="main-content">
            <Topbar />
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/desks" element={<DeskBooking />} />
              <Route path="/rooms" element={<RoomBooking />} />
              <Route path="/parking" element={<ParkingBooking />} />
              <Route path="/admin" element={<Admin />} />
            </Routes>
          </div>
        </div>
      </Router>
    </BookingProvider>
  );
}
