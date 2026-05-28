import React from 'react';
import { NavLink } from 'react-router-dom';
import { Monitor, Calendar, Car, LayoutDashboard, Settings } from 'lucide-react';
import './Layout.css';

export function Sidebar() {
  return (
    <aside className="sidebar glass">
      <div className="sidebar-header">
        <div className="logo"></div>
        <h2>BfJ Booking</h2>
      </div>
      
      <nav className="sidebar-nav">
        <NavLink to="/" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'} end>
          <LayoutDashboard size={20} />
          <span>Übersicht</span>
        </NavLink>
        
        <NavLink to="/desks" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>
          <Monitor size={20} />
          <span>Arbeitsplätze</span>
        </NavLink>
        
        <NavLink to="/rooms" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>
          <Calendar size={20} />
          <span>Besprechungsräume</span>
        </NavLink>
        
        <NavLink to="/parking" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>
          <Car size={20} />
          <span>Parkplätze</span>
        </NavLink>
      </nav>
      
      <div className="sidebar-footer">
        <NavLink to="/admin" className={({isActive}) => isActive ? 'nav-item active' : 'nav-item'}>
          <Settings size={20} />
          <span>Verwaltung</span>
        </NavLink>
      </div>
    </aside>
  );
}
