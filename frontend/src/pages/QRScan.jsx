import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ScanLine, CheckCircle2, AlertCircle } from 'lucide-react';
import { API, formatApiError } from '../lib/api';

export function QRScan() {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('booking'); // booking | success | error
  const [message, setMessage] = useState('Buchung wird durchgeführt…');
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await API.post('/qr/scan', { resource_type: type, resource_id: id });
        setBooking(data);
        setStatus('success');
        setMessage('Spontanbuchung erfolgreich.');
      } catch (e) {
        setStatus('error');
        setMessage(formatApiError(e));
      }
    })();
  }, [type, id]);

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #001f48, #003c7d)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }} data-testid="qr-scan-page">
      <div style={{ background: 'white', borderRadius: 18, padding: 32, maxWidth: 420, width: '100%', textAlign: 'center', boxShadow: '0 24px 60px rgba(0,0,0,0.4)' }}>
        <div style={{ display: 'inline-flex', padding: 16, borderRadius: '50%', background: 'var(--accent-soft)', marginBottom: 18 }}>
          {status === 'booking' && <ScanLine size={32} color="var(--accent-color)" />}
          {status === 'success' && <CheckCircle2 size={32} color="var(--success)" />}
          {status === 'error' && <AlertCircle size={32} color="var(--danger)" />}
        </div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', marginBottom: 8 }}>
          {status === 'success' ? 'Gebucht!' : status === 'error' ? 'Fehlgeschlagen' : 'QR-Spontanbuchung'}
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>{message}</p>
        {booking && (
          <div style={{ background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)', padding: 14, marginBottom: 18, textAlign: 'left' }}>
            <div className="small muted">Ressource</div>
            <strong>{booking.resource_name}</strong>
            <div className="small muted" style={{ marginTop: 6 }}>Datum: {booking.date}</div>
          </div>
        )}
        <button className="btn-primary full-width" onClick={() => navigate('/')} data-testid="qr-back-home">
          Zur Übersicht
        </button>
      </div>
    </div>
  );
}
