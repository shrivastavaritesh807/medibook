import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { Alert, Avatar, Pagination, SkeletonRows, usePagination } from '../../components/ui.jsx';

export default function AdminPatients() {
  const [patients, setPatients] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/patients').then(setPatients).catch((err) => setError(err.message));
  }, []);

  const filtered = (patients || []).filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q.toLowerCase()) ||
      p.email.toLowerCase().includes(q.toLowerCase()) ||
      (p.phone || '').includes(q)
  );
  const { slice, page, total, setPage } = usePagination(filtered, 15);

  if (error) return <Alert>{error}</Alert>;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Patients</h1>
          <p className="muted">All registered patients and their booking activity.</p>
        </div>
      </div>

      <div className="filters">
        <input
          className="filter-search"
          placeholder="Search by name, email or phone…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {patients && (
          <span className="muted small">
            {filtered.length} of {patients.length}
          </span>
        )}
      </div>

      {!patients ? (
        <SkeletonRows n={8} />
      ) : (
        <>
          <div className="card table-card">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Appointments</th>
                  <th>Outstanding dues</th>
                  <th>Registered on</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((p) => (
                  <tr key={p.id}>
                    <td className="cell-with-avatar">
                      <Avatar name={p.name} small /> {p.name}
                    </td>
                    <td>{p.email}</td>
                    <td>{p.phone || '—'}</td>
                    <td>{p.total_appointments}</td>
                    <td>
                      {p.outstanding > 0 ? (
                        <span className="badge badge-unpaid">₹{p.outstanding}</span>
                      ) : (
                        <span className="muted small">Nil</span>
                      )}
                    </td>
                    <td>{new Date(p.created_at + 'Z').toLocaleDateString('en-IN')}</td>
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
