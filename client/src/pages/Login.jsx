import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../auth.jsx';
import { Alert } from '../components/ui.jsx';

const POINTS = [
  ['Book in seconds', 'Live slot availability for every doctor, every day — no phone calls.'],
  ['Your records, always', 'Every diagnosis and e-prescription stays in your account forever.'],
  ['Smart reminders', 'Get notified about confirmations, prescriptions and tomorrow’s visits.'],
];

export function AuthShell({ children }) {
  return (
    <div className="auth-layout">
      <div className="auth-brand">
        <h1>Healthcare that runs on time.</h1>
        <p>
          MediBook connects you with the clinic's specialists — search, book a live slot, and keep
          your entire consultation history in one place.
        </p>
        <div className="auth-points">
          {POINTS.map(([t, d]) => (
            <div className="auth-point" key={t}>
              <span className="tick">✓</span>
              <p>
                <b>{t}</b>
                {d}
              </p>
            </div>
          ))}
        </div>
      </div>
      <div className="auth-form-side">{children}</div>
    </div>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email, password);
      navigate(homeFor(user), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <h2>Welcome back</h2>
        <p className="muted">Sign in to book and manage appointments.</p>
        <Alert>{error}</Alert>
        <form onSubmit={submit} className="form">
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <button className="btn btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
        <p className="muted small" style={{ marginTop: '0.9rem' }}>
          New patient? <Link to="/register">Create an account</Link>
        </p>
        <div className="demo-box">
          <strong>Demo accounts</strong>
          <div>
            Patient — <code>patient@example.com</code> / <code>Patient@123</code>
          </div>
          <div>
            Doctor — <code>doctor@medibook.com</code> / <code>Doctor@123</code>
          </div>
          <div>
            Admin — <code>admin@medibook.com</code> / <code>Admin@123</code>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
