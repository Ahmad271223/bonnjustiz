import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Layout.css';

export function Topbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const initials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const onSearch = (e) => {
    e.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="topbar" data-testid="app-topbar">
      <form className="topbar-search" onSubmit={onSearch}>
        <Search size={18} color="var(--text-muted)" />
        <input
          data-testid="topbar-search-input"
          placeholder="Personen oder Arbeitsplätze suchen…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>
      <div className="flex items-center gap-4">
        {user?.role === 'admin' && <span className="bund-tag">Administrator</span>}
        <div className="user-profile" data-testid="user-profile">
          <div className="avatar">{initials}</div>
          <div className="flex-col" style={{ lineHeight: 1.2 }}>
            <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{user?.name}</span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>{user?.email}</span>
          </div>
        </div>
        <button className="icon-btn" onClick={logout} title="Abmelden" data-testid="logout-button">
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
