import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Monitor, Calendar, Car, LayoutDashboard, Settings,
  Star, Search, BarChart3, ShieldCheck, ShieldAlert
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Layout.css';

export function Sidebar() {
  const { user } = useAuth();
  return (
    <aside className="sidebar" data-testid="app-sidebar">
      <div className="sidebar-header">
        <div className="crest"><span className="cockade" /></div>
        <div>
          <h2>BfJ Booking</h2>
          <div className="subtitle">Bundesamt für Justiz</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="section-label">Buchen</div>
        <NavLink to="/" end className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-dashboard">
          <LayoutDashboard size={18} /><span>Übersicht</span>
        </NavLink>
        <NavLink to="/desks" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-desks">
          <Monitor size={18} /><span>Arbeitsplätze</span>
        </NavLink>
        <NavLink to="/rooms" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-rooms">
          <Calendar size={18} /><span>Besprechungsräume</span>
        </NavLink>
        <NavLink to="/parking" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-parking">
          <Car size={18} /><span>Parkplätze</span>
        </NavLink>

        <div className="section-label">Persönlich</div>
        <NavLink to="/favorites" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-favorites">
          <Star size={18} /><span>Favoriten</span>
        </NavLink>
        <NavLink to="/search" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-search">
          <Search size={18} /><span>Personensuche</span>
        </NavLink>

        <div className="section-label">Notfall &amp; Analyse</div>
        <NavLink to="/onsite" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-onsite">
          <ShieldAlert size={18} /><span>Heute vor Ort</span>
        </NavLink>
        <NavLink to="/analytics" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-analytics">
          <BarChart3 size={18} /><span>Auslastung</span>
        </NavLink>
      </nav>

      <div className="sidebar-footer">
        {user?.role === 'admin' && (
          <NavLink to="/admin" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} data-testid="nav-admin">
            <ShieldCheck size={18} /><span>Verwaltung</span>
          </NavLink>
        )}
      </div>
    </aside>
  );
}
