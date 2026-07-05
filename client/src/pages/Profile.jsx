import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../components/toast.jsx';
import { Avatar, Stars } from '../components/ui.jsx';

export default function Profile() {
  const { user, applyUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user: updated, token } = await api.patch('/auth/me', { name, phone });
      applyUser(updated, token);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.next !== pw.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await api.post('/auth/change-password', { current_password: pw.current, new_password: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      toast.success('Password changed.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>My profile</h1>
          <p className="muted">Your account details and security settings.</p>
        </div>
      </div>

      <div className="booking-layout">
        <div className="card">
          <div className="doctor-card-head" style={{ marginBottom: '0.8rem' }}>
            <Avatar name={user.name} />
            <div>
              <h2 style={{ margin: 0 }}>{user.name}</h2>
              <span className="chip-static" style={{ textTransform: 'capitalize' }}>{user.role}</span>
            </div>
          </div>
          <p className="muted small">{user.email}</p>
          {user.doctor && (
            <>
              <p className="muted small">
                {user.doctor.specialization} · {user.doctor.qualification}
              </p>
              <p className="muted small">₹{user.doctor.consultation_fee} per consultation</p>
            </>
          )}

          <form onSubmit={saveProfile} className="form" style={{ marginTop: '1rem' }}>
            <label>
              Full name
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Phone
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optional" />
            </label>
            <button className="btn" disabled={busy}>
              Save changes
            </button>
          </form>
        </div>

        <div className="card">
          <h3>Change password</h3>
          <p className="muted small">Use at least 6 characters. You'll stay signed in.</p>
          <form onSubmit={changePassword} className="form" style={{ marginTop: '0.9rem' }}>
            <label>
              Current password
              <input
                type="password"
                value={pw.current}
                onChange={(e) => setPw({ ...pw, current: e.target.value })}
                required
              />
            </label>
            <div className="form-row">
              <label>
                New password
                <input
                  type="password"
                  value={pw.next}
                  onChange={(e) => setPw({ ...pw, next: e.target.value })}
                  minLength={6}
                  required
                />
              </label>
              <label>
                Confirm new password
                <input
                  type="password"
                  value={pw.confirm}
                  onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                  minLength={6}
                  required
                />
              </label>
            </div>
            <button className="btn" disabled={busy}>
              Change password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
