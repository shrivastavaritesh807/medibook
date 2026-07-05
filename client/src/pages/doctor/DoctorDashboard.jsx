import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useToast } from '../../components/toast.jsx';
import {
  Alert, CountUp, EmptyState, Modal, Pagination, PayBadge, SkeletonRows, SkeletonTiles,
  StatusBadge, formatDate, usePagination,
} from '../../components/ui.jsx';
import { CalIcon, ClockIcon, CheckIcon, StarIcon, HistoryIcon } from '../../components/icons.jsx';

const todayStr = () => new Date().toLocaleDateString('en-CA');
const EMPTY_ITEM = { medicine: '', dosage: '', duration: '', instructions: '' };

function StatTiles({ stats }) {
  if (!stats) return <SkeletonTiles n={4} />;
  const tiles = [
    { icon: <CalIcon />, cls: '', value: <CountUp value={stats.today} />, label: 'Booked today' },
    { icon: <ClockIcon />, cls: 'blue', value: <CountUp value={stats.upcoming_week} />, label: 'Upcoming (7 days)' },
    { icon: <CheckIcon />, cls: 'green', value: <CountUp value={stats.completed_total} />, label: 'Consultations completed' },
    {
      icon: <StarIcon />, cls: 'amber',
      value: stats.avg_rating ? `${stats.avg_rating} ★` : '—',
      label: `Average rating (${stats.review_count} reviews)`,
    },
  ];
  return (
    <div className="stat-grid">
      {tiles.map((t) => (
        <div className="card stat-tile" key={t.label}>
          <div className={`stat-ico ${t.cls}`}>{t.icon}</div>
          <div className="stat-body">
            <span className="stat-value">{t.value}</span>
            <span className="stat-label">{t.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function HistoryModal({ patientId, patientName, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get(`/patients/${patientId}/history`).then(setData).catch((err) => setError(err.message));
  }, [patientId]);

  return (
    <Modal title={`Medical history — ${patientName}`} onClose={onClose} wide>
      <Alert>{error}</Alert>
      {!data ? (
        <SkeletonRows n={4} />
      ) : data.visits.length === 0 ? (
        <EmptyState icon={<HistoryIcon />}>No completed visits on record for this patient yet.</EmptyState>
      ) : (
        <div className="timeline">
          {data.visits.map((v) => (
            <div className="tl-item" key={v.id}>
              <div className="tl-date">
                {formatDate(v.date)} · {v.doctor_name} ({v.specialization})
              </div>
              <div className="tl-title">{v.diagnosis || 'Consultation'}</div>
              <div className="tl-body">
                {v.reason && (
                  <div>
                    <em>Reason:</em> {v.reason}
                  </div>
                )}
                {v.notes && (
                  <div>
                    <em>Advice:</em> {v.notes}
                  </div>
                )}
                {v.medicines.length > 0 && (
                  <div>
                    <em>Medicines:</em> {v.medicines.map((m) => m.medicine).join(', ')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

export default function DoctorDashboard() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [date, setDate] = useState(todayStr());
  const [status, setStatus] = useState('');
  const [allDates, setAllDates] = useState(true);
  const [appointments, setAppointments] = useState(null);
  const [error, setError] = useState('');

  const [completing, setCompleting] = useState(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);
  const [busy, setBusy] = useState(false);
  const [prescription, setPrescription] = useState(null);
  const [history, setHistory] = useState(null);

  const { slice, page, total, setPage } = usePagination(appointments || [], 12);

  const loadStats = () => api.get('/doctors/me/stats').then(setStats).catch(() => {});
  const load = () => {
    const params = new URLSearchParams();
    if (!allDates) params.set('date', date);
    if (status) params.set('status', status);
    api.get(`/appointments?${params}`).then(setAppointments).catch((err) => setError(err.message));
  };
  useEffect(() => {
    loadStats();
  }, []);
  useEffect(load, [date, status, allDates]);

  const openComplete = (appt) => {
    setCompleting(appt);
    setDiagnosis('');
    setNotes('');
    setItems([{ ...EMPTY_ITEM }]);
  };

  const setItem = (idx, key, value) => {
    setItems(items.map((item, i) => (i === idx ? { ...item, [key]: value } : item)));
  };

  const submitComplete = async () => {
    setBusy(true);
    try {
      await api.patch(`/appointments/${completing.id}/complete`, { diagnosis, notes, items });
      setCompleting(null);
      toast.success('Consultation completed — prescription saved.');
      load();
      loadStats();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      await api.patch(`/appointments/${id}/cancel`);
      toast.info('Appointment cancelled.');
      load();
      loadStats();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const markPaid = async (a) => {
    if (!window.confirm(`Record payment of ₹${a.amount} from ${a.patient_name}?`)) return;
    try {
      await api.patch(`/appointments/${a.id}/pay`);
      toast.success('Payment recorded.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const viewPrescription = async (id) => {
    try {
      setPrescription(await api.get(`/appointments/${id}/prescription`));
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Your practice</h1>
          <p className="muted">Consultations, prescriptions and payments at a glance.</p>
        </div>
      </div>

      <StatTiles stats={stats} />

      <div className="filters">
        <label className="inline">
          <input type="checkbox" checked={allDates} onChange={(e) => setAllDates(e.target.checked)} /> All dates
        </label>
        {!allDates && <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="BOOKED">Booked</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        {appointments && (
          <span className="muted small" style={{ marginLeft: 'auto' }}>
            {appointments.length} appointment{appointments.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <Alert>{error}</Alert>

      {!appointments ? (
        <SkeletonRows n={6} />
      ) : appointments.length === 0 ? (
        <EmptyState icon={<CalIcon />}>No appointments for the selected filters.</EmptyState>
      ) : (
        <>
          <div className="card table-card">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Date & time</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.patient_name}</strong>
                      <div className="muted small">{a.patient_phone || '—'}</div>
                    </td>
                    <td>
                      {formatDate(a.date)}
                      <div className="muted small">
                        {a.start_time} – {a.end_time}
                        {a.rescheduled_count > 0 && ' · rescheduled'}
                      </div>
                    </td>
                    <td className="reason-cell">{a.reason || '—'}</td>
                    <td>
                      <StatusBadge status={a.status} />
                    </td>
                    <td>
                      {a.status === 'CANCELLED' ? (
                        <span className="muted small">—</span>
                      ) : (
                        <>
                          <PayBadge status={a.payment_status} />
                          {a.payment_status === 'UNPAID' && (
                            <button className="btn btn-ghost btn-sm" style={{ marginLeft: 4 }} onClick={() => markPaid(a)}>
                              ₹{a.amount} received
                            </button>
                          )}
                        </>
                      )}
                    </td>
                    <td className="actions">
                      <button
                        className="icon-btn"
                        style={{ width: 30, height: 30 }}
                        title="Medical history"
                        onClick={() => setHistory({ id: a.patient_id, name: a.patient_name })}
                      >
                        <HistoryIcon />
                      </button>
                      {a.status === 'BOOKED' && (
                        <>
                          <button className="btn btn-sm" onClick={() => openComplete(a)}>
                            Complete
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => cancel(a.id)}>
                            Cancel
                          </button>
                        </>
                      )}
                      {a.has_prescription > 0 && (
                        <button className="btn btn-outline btn-sm" onClick={() => viewPrescription(a.id)}>
                          Rx
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} total={total} setPage={setPage} />
        </>
      )}

      {history && <HistoryModal patientId={history.id} patientName={history.name} onClose={() => setHistory(null)} />}

      {completing && (
        <Modal title={`Complete visit — ${completing.patient_name}`} onClose={() => setCompleting(null)} wide>
          <p className="muted small">
            Tip: use the history icon on the appointment row to review this patient's past diagnoses first.
          </p>
          <label className="stacked">
            Diagnosis *
            <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="e.g. Viral fever" />
          </label>
          <label className="stacked">
            Advice / notes
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>

          <span className="label">Medicines</span>
          {items.map((item, idx) => (
            <div className="rx-item-row" key={idx}>
              <input placeholder="Medicine" value={item.medicine} onChange={(e) => setItem(idx, 'medicine', e.target.value)} />
              <input placeholder="Dosage" value={item.dosage} onChange={(e) => setItem(idx, 'dosage', e.target.value)} />
              <input placeholder="Duration" value={item.duration} onChange={(e) => setItem(idx, 'duration', e.target.value)} />
              <input placeholder="Instructions" value={item.instructions} onChange={(e) => setItem(idx, 'instructions', e.target.value)} />
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setItems(items.filter((_, i) => i !== idx))}
                disabled={items.length === 1}
              >
                ×
              </button>
            </div>
          ))}
          <button className="btn btn-outline btn-sm" onClick={() => setItems([...items, { ...EMPTY_ITEM }])}>
            + Add medicine
          </button>

          <div className="modal-actions">
            <button className="btn" onClick={submitComplete} disabled={!diagnosis.trim() || busy}>
              {busy ? 'Saving…' : 'Save & mark completed'}
            </button>
            <button className="btn btn-outline" onClick={() => setCompleting(null)}>
              Discard
            </button>
          </div>
        </Modal>
      )}

      {prescription && (
        <Modal title="Prescription" onClose={() => setPrescription(null)} wide>
          <p>
            <strong>Patient:</strong> {prescription.appointment.patient_name}
          </p>
          <p>
            <strong>Diagnosis:</strong> {prescription.diagnosis}
          </p>
          {prescription.notes && (
            <p>
              <strong>Advice:</strong> {prescription.notes}
            </p>
          )}
          {prescription.items.length > 0 && (
            <table className="rx-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Dosage</th>
                  <th>Duration</th>
                  <th>Instructions</th>
                </tr>
              </thead>
              <tbody>
                {prescription.items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.medicine}</td>
                    <td>{item.dosage}</td>
                    <td>{item.duration}</td>
                    <td>{item.instructions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}
    </div>
  );
}
