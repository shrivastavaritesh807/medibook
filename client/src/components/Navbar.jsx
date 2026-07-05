import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../auth.jsx';
import NotificationBell from './NotificationBell.jsx';
import { SunIcon, MoonIcon } from './icons.jsx';

const LINKS = {
  patient: [
    { to: '/', label: 'Find Doctors' },
    { to: '/appointments', label: 'My Appointments' },
  ],
  doctor: [
    { to: '/doctor', label: 'Appointments' },
    { to: '/doctor/availability', label: 'Schedule & Leave' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard' },
    { to: '/admin/doctors', label: 'Doctors' },
    { to: '/admin/appointments', label: 'Appointments' },
    { to: '/admin/patients', label: 'Patients' },
  ],
};

function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('medibook_theme', theme);
  }, [theme]);
  return (
    <button
      className="icon-btn"
      onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
    >
      {theme === 'light' ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={homeFor(user)} className="brand">
          <span className="brand-mark">+</span> MediBook
        </Link>
        {user && (
          <nav className="nav-links">
            {(LINKS[user.role] || []).map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/' || l.to === '/admin' || l.to === '/doctor'}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="nav-user">
          <ThemeToggle />
          {user ? (
            <>
              <NotificationBell />
              <Link className="nav-user-name" to="/profile" title="My profile">
                {user.name} <span className="nav-role">({user.role})</span>
              </Link>
              <button className="btn btn-outline btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-outline btn-sm" to="/login">
                Sign in
              </Link>
              <Link className="btn btn-sm" to="/register">
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
