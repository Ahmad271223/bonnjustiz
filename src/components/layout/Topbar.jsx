import React from 'react';
import './Layout.css';
import { users } from '../../data/mockData';
import { Bell } from 'lucide-react';

export function Topbar() {
  const currentUser = users[0]; // Mocking the current logged in user

  return (
    <header className="topbar glass">
      <div className="flex items-center gap-6">
        <button className="icon-btn" aria-label="Benachrichtigungen">
          <Bell size={20} />
        </button>
        <div className="user-profile">
          <div className="avatar">
            {currentUser.name.split(' ').map(n => n[0]).join('')}
          </div>
          <div className="flex-col">
            <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{currentUser.name}</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{currentUser.role}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
