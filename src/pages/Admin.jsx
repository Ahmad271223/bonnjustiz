import React from 'react';
import { users, systemStats } from '../data/mockData';
import { Settings, Users, FileText, Database, ShieldCheck, Server } from 'lucide-react';

export function Admin() {
  return (
    <div className="page-container flex-col" style={{ height: '100%' }}>
      <div className="page-header">
        <h1 className="page-title">Verwaltung & Systemstatus</h1>
        <p className="page-subtitle">Administration, Lizenzverwaltung und Compliance (BfJ-Spezifikationen).</p>
      </div>
      
      <div className="dashboard-grid">
        <div className="card stat-card glass">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 113, 227, 0.1)', color: 'var(--accent-color)' }}>
            <Database size={24} />
          </div>
          <div className="stat-info">
            <h3>Aktive Lizenzen</h3>
            <p className="stat-value">{systemStats.totalEmployees} / {systemStats.totalLicenses}</p>
          </div>
        </div>

        <div className="card stat-card glass">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(52, 199, 89, 0.1)', color: 'var(--success)' }}>
            <Server size={24} />
          </div>
          <div className="stat-info">
            <h3>Infrastruktur</h3>
            <p className="stat-value" style={{ fontSize: '1rem', marginTop: '4px' }}>Hosting in DE (C5 & ISO27001)</p>
          </div>
        </div>

        <div className="card stat-card glass">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 0, 0, 0.1)', color: 'var(--text-primary)' }}>
            <ShieldCheck size={24} />
          </div>
          <div className="stat-info">
            <h3>Datenschutz</h3>
            <p className="stat-value" style={{ fontSize: '1rem', marginTop: '4px' }}>DSGVO-konform</p>
          </div>
        </div>
      </div>
      
      <div className="dashboard-content" style={{ gridTemplateColumns: '1fr' }}>
        <div className="card glass" style={{ padding: '24px' }}>
          <h2 style={{ marginBottom: '16px', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={20} /> Rollen- und Rechteverwaltung
          </h2>
          
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '16px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                <th style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>Name</th>
                <th style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>Rolle (Rechte)</th>
                <th style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>Zusatzfunktion (Label)</th>
                <th style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>Aktion</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px 8px', fontWeight: 500 }}>{user.name}</td>
                  <td style={{ padding: '12px 8px' }}>{user.role}</td>
                  <td style={{ padding: '12px 8px' }}>
                    {user.labels.map(label => (
                      <span key={label} style={{ background: 'var(--bg-color)', padding: '4px 8px', borderRadius: '4px', fontSize: '0.8rem', marginRight: '4px' }}>
                        {label}
                      </span>
                    ))}
                    {user.labels.length === 0 && <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Keine</span>}
                  </td>
                  <td style={{ padding: '12px 8px' }}>
                    <button style={{ color: 'var(--accent-color)', fontSize: '0.875rem' }}>Bearbeiten</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          <button className="btn-primary" style={{ marginTop: '24px' }}>Nutzer hinzufügen</button>
        </div>
        
        <div className="card glass" style={{ padding: '24px' }}>
          <h2 style={{ marginBottom: '16px', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={20} /> Raum- und Gebäudepläne verwalten (3 Liegenschaften)
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Laden Sie aktuelle Floorplans hoch. Insgesamt werden {systemStats.totalDesks} Arbeitsplätze und {systemStats.totalParkings} Parkplätze abgebildet.
          </p>
          <div style={{ border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-md)', padding: '48px', textAlign: 'center', backgroundColor: 'var(--bg-color)' }}>
            <p style={{ color: 'var(--text-secondary)' }}>Ziehen Sie Floorplan-Dateien (z.B. PDF, SVG) hierhin</p>
          </div>
        </div>
      </div>
    </div>
  );
}
