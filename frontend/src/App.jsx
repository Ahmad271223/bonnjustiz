import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { DeskBooking } from './pages/DeskBooking';
import { RoomBooking } from './pages/RoomBooking';
import { ParkingBooking } from './pages/ParkingBooking';
import { Admin } from './pages/Admin';
import { Analytics } from './pages/Analytics';
import { Search as SearchPage } from './pages/Search';
import { Favorites } from './pages/Favorites';
import { QRScan } from './pages/QRScan';
import { Onsite } from './pages/Onsite';

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="muted" data-testid="loading">Wird geladen…</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
            <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
            <Route path="/qr/:type/:id" element={<ProtectedRoute><QRScan /></ProtectedRoute>} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/desks" element={<DeskBooking />} />
                      <Route path="/rooms" element={<RoomBooking />} />
                      <Route path="/parking" element={<ParkingBooking />} />
                      <Route path="/favorites" element={<Favorites />} />
                      <Route path="/onsite" element={<Onsite />} />
                      <Route path="/search" element={<SearchPage />} />
                      <Route path="/analytics" element={<Analytics />} />
                      <Route
                        path="/admin"
                        element={
                          <ProtectedRoute adminOnly>
                            <Admin />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </AppShell>
                </ProtectedRoute>
              }
            />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
