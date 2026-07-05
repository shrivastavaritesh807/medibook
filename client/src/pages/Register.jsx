import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Alert } from '../components/ui.jsx';
import { AuthShell } from './Login.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await register({ name: form.name, email: form.email, phone: form.phone, password: form.password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <h2>Create patient account</h2>
        <p className="muted">Register to start booking appointments online.</p>
        <Alert>{error}</Alert>
        <form onSubmit={submit} className="form">
          <label>
            Full name
            <input value={form.name} onChange={set('name')} required autoFocus />
          </label>
          <label>
            Email
            <input type="email" value={form.email} onChange={set('email')} required />
          </label>
          <label>
            Phone
            <input value={form.phone} onChange={set('phone')} placeholder="Optional" />
          </label>
          <div className="form-row">
            <label>
              Password
              <input type="password" value={form.password} onChange={set('password')} minLength={6} required />
            </label>
            <label>
              Confirm password
              <input type="password" value={form.confirm} onChange={set('confirm')} minLength={6} required />
            </label>
          </div>
          <button className="btn btn-block" disabled={busy}>
            {busy ? 'Creating account…' : 'Register'}
          </button>
        </form>
        <p className="muted small" style={{ marginTop: '0.9rem' }}>
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </AuthShell>
  );
}
