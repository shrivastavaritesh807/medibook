import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useToast } from '../../components/toast.jsx';
import { Alert, EmptyState, formatDate } from '../../components/ui.jsx';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOT_SIZES = [10, 15, 20, 30, 45, 60];
const todayStr = () => new Date().toLocaleDateString('en-CA');

export default function Availability() {
  const toast = useToast();
  const [windows, setWindows] = useState(null);
  const [timeOff, setTimeOff] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [leave, setLeave] = useState({ start_date: todayStr(), end_date: todayStr(), reason: '' });

  useEffect(() => {
    api.get('/doctors/me/availability').then(setWindows).catch((err) => setError(err.message));
    api.get('/doctors/me/time-off').then(setTimeOff).catch(() => {});
  }, []);

  const set = (idx, key, value) => {
    setWindows(windows.map((w, i) => (i === idx ? { ...w, [key]: value } : w)));
  };

  const addWindow = () => {
    setWindows([...windows, { day_of_week: 1, start_time: '09:00', end_time: '13:00', slot_minutes: 30 }]);
  };

  const save = async () => {
    setBusy(true);
    try {
      const cleaned = windows.map((w) => ({
        day_of_week: Number(w.day_of_week),
        start_time: w.start_time,
        end_time: w.end_time,
        slot_minutes: Number(w.slot_minutes),
      }));
      const saved = await api.put('/doctors/me/availability', { windows: cleaned });
      setWindows(saved);
      toast.success('Weekly schedule updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const addLeave = async () => {
    try {
      await api.post('/doctors/me/time-off', leave);
      toast.success('Leave added — those dates are now blocked for booking.');
      setLeave({ start_date: todayStr(), end_date: todayStr(), reason: '' });
      setTimeOff(await api.get('/doctors/me/time-off'));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const removeLeave = async (id) => {
    try {
      await api.del(`/doctors/me/time-off/${id}`);
      toast.info('Leave removed — slots are open again.');
      setTimeOff(await api.get('/doctors/me/time-off'));
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!windows) return <div className="page-loading">Loading…</div>;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Schedule & leave</h1>
          <p className="muted">Patients can book slots inside these weekly windows, except on leave days.</p>
        </div>
        <button className="btn" onClick={save} disabled={busy}>
          {busy ? 'Saving…' : 'Save schedule'}
        </button>
      </div>

      <Alert>{error}</Alert>

      <div className="card">
        <h3>Weekly consulting windows</h3>
        {windows.length === 0 && <EmptyState>No consulting hours set. Add a window below.</EmptyState>}
        {windows.map((w, idx) => (
          <div className="availability-row" key={idx}>
            <select value={w.day_of_week} onChange={(e) => set(idx, 'day_of_week', Number(e.target.value))}>
              {DAYS.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
            <input type="time" value={w.start_time} onChange={(e) => set(idx, 'start_time', e.target.value)} />
            <span className="muted">to</span>
            <input type="time" value={w.end_time} onChange={(e) => set(idx, 'end_time', e.target.value)} />
            <select value={w.slot_minutes} onChange={(e) => set(idx, 'slot_minutes', Number(e.target.value))}>
              {SLOT_SIZES.map((m) => (
                <option key={m} value={m}>
                  {m} min slots
                </option>
              ))}
            </select>
            <button className="btn btn-ghost btn-sm" onClick={() => setWindows(windows.filter((_, i) => i !== idx))}>
              Remove
            </button>
          </div>
        ))}
        <button className="btn btn-outline" onClick={addWindow}>
          + Add window
        </button>
      </div>

      <div className="card" style={{ marginTop: '1.05rem' }}>
        <h3>Time off / leave</h3>
        <p className="muted small">Booking is blocked for these dates — patients see "the doctor is on leave".</p>
        <div className="filters" style={{ marginTop: '0.8rem' }}>
          <label className="inline">
            From
            <input
              type="date"
              min={todayStr()}
              value={leave.start_date}
              onChange={(e) => setLeave({ ...leave, start_date: e.target.value })}
            />
          </label>
          <label className="inline">
            To
            <input
              type="date"
              min={leave.start_date}
              value={leave.end_date}
              onChange={(e) => setLeave({ ...leave, end_date: e.target.value })}
            />
          </label>
          <input
            placeholder="Reason (optional)"
            value={leave.reason}
            onChange={(e) => setLeave({ ...leave, reason: e.target.value })}
          />
          <button className="btn btn-sm" onClick={addLeave}>
            + Add leave
          </button>
        </div>

        {timeOff && timeOff.length > 0 ? (
          timeOff.map((t) => (
            <div className="timeoff-row" key={t.id}>
              <strong>
                {formatDate(t.start_date)}
                {t.end_date !== t.start_date && <> → {formatDate(t.end_date)}</>}
              </strong>
              <span className="muted small">{t.reason || 'Leave'}</span>
              <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={() => removeLeave(t.id)}>
                Remove
              </button>
            </div>
          ))
        ) : (
          <p className="muted small" style={{ marginTop: '0.8rem' }}>
            No upcoming leave.
          </p>
        )}
      </div>
    </div>
  );
}
