import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useToast } from '../../components/toast.jsx';
import {
  Alert, EmptyState, Pagination, PayBadge, SkeletonRows, StatusBadge, downloadCSV,
  formatDate, usePagination,
} from '../../components/ui.jsx';
import { CalIcon, DownloadIcon } from '../../components/icons.jsx';

export default function AdminAppointments() {
  const toast = useToast();
  const [appointments, setAppointments] = useState(null);
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (status) params.set('status', status);
    api.get(`/appointments?${params}`).then(setAppointments).catch((err) => setError(err.message));
  };
  useEffect(load, [date, status]);

  const filtered = (appointments || []).filter(
    (a) =>
      !q ||
      a.patient_name.toLowerCase().includes(q.toLowerCase()) ||
      a.doctor_name.toLowerCase().includes(q.toLowerCase())
  );
  const { slice, page, total, setPage } = usePagination(filtered, 15);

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

  const exportCSV = () => {
    downloadCSV(
      `medibook-appointments-${new Date().toLocaleDateString('en-CA')}.csv`,
      ['ID', 'Patient', 'Doctor', 'Specialization', 'Date', 'Start', 'End', 'Status', 'Amount', 'Payment', 'Reason'],
      filtered.map((a) => [
        a.id, a.patient_name, a.doctor_name, a.specialization, a.date,
        a.start_time, a.end_time, a.status, a.amount, a.payment_status, a.reason || '',
      ])
    );
    toast.success(`Exported ${filtered.length} rows to CSV.`);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>All appointments</h1>
          <p className="muted">Every booking across the clinic.</p>
        </div>
        <button className="btn btn-outline" onClick={exportCSV} disabled={!filtered.length}>
          <DownloadIcon /> Export CSV
        </button>
      </div>

      <div className="filters">
        <input
          className="filter-search"
          placeholder="Search by patient or doctor…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="BOOKED">Booked</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        {(date || status || q) && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setDate('');
              setStatus('');
              setQ('');
            }}
          >
            Clear
          </button>
        )}
        {appointments && (
          <span className="muted small">
            {filtered.length} of {appointments.length}
          </span>
        )}
      </div>

      <Alert>{error}</Alert>

      {!appointments ? (
        <SkeletonRows n={8} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<CalIcon />}>No appointments match the selected filters.</EmptyState>
      ) : (
        <>
          <div className="card table-card">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Date & time</th>
                  <th>Status</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((a) => (
                  <tr key={a.id}>
                    <td>{a.id}</td>
                    <td>
                      <strong>{a.patient_name}</strong>
                    </td>
                    <td>
                      {a.doctor_name}
                      <div className="muted small">{a.specialization}</div>
                    </td>
                    <td>
                      {formatDate(a.date)}
                      <div className="muted small">
                        {a.start_time} – {a.end_time}
                      </div>
                    </td>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} total={total} setPage={setPage} />
        </>
      )}
    </div>
  );
}
