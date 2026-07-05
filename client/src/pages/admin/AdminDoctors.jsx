import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useToast } from '../../components/toast.jsx';
import { Alert, Avatar, Modal, Pagination, SkeletonRows, Stars, usePagination } from '../../components/ui.jsx';
import { EditIcon } from '../../components/icons.jsx';

const EMPTY = {
  name: '', email: '', password: '', phone: '',
  specialization: '', qualification: '', experience_years: 0, consultation_fee: 0, bio: '',
};

export default function AdminDoctors() {
  const toast = useToast();
  const [doctors, setDoctors] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null); // doctor being edited
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api.get('/doctors').then(setDoctors).catch((err) => setError(err.message));
  };
  useEffect(load, []);

  const filtered = (doctors || []).filter(
    (d) =>
      !q ||
      d.name.toLowerCase().includes(q.toLowerCase()) ||
      d.specialization.toLowerCase().includes(q.toLowerCase())
  );
  const { slice, page, total, setPage } = usePagination(filtered, 12);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const openAdd = () => {
    setForm(EMPTY);
    setAdding(true);
  };

  const openEdit = (d) => {
    setForm({
      name: d.name, phone: d.phone || '', specialization: d.specialization,
      qualification: d.qualification || '', experience_years: d.experience_years,
      consultation_fee: d.consultation_fee, bio: d.bio || '',
    });
    setEditing(d);
  };

  const submitAdd = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/doctors', {
        ...form,
        experience_years: Number(form.experience_years),
        consultation_fee: Number(form.consultation_fee),
      });
      setAdding(false);
      toast.success('Doctor added with a default weekly schedule — they can edit it after logging in.');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitEdit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/admin/doctors/${editing.id}`, {
        name: form.name, phone: form.phone, specialization: form.specialization,
        qualification: form.qualification, experience_years: Number(form.experience_years),
        consultation_fee: Number(form.consultation_fee), bio: form.bio,
      });
      setEditing(null);
      toast.success('Doctor profile updated.');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fields = (isEdit) => (
    <>
      <div className="form-row">
        <label>
          Full name *
          <input value={form.name} onChange={set('name')} required placeholder="Dr. …" />
        </label>
        <label>
          Specialization *
          <input value={form.specialization} onChange={set('specialization')} required />
        </label>
      </div>
      {!isEdit && (
        <div className="form-row">
          <label>
            Email *
            <input type="email" value={form.email} onChange={set('email')} required />
          </label>
          <label>
            Initial password *
            <input value={form.password} onChange={set('password')} required minLength={6} />
          </label>
        </div>
      )}
      <div className="form-row">
        <label>
          Qualification
          <input value={form.qualification} onChange={set('qualification')} />
        </label>
        <label>
          Phone
          <input value={form.phone} onChange={set('phone')} />
        </label>
      </div>
      <div className="form-row">
        <label>
          Experience (years)
          <input type="number" min="0" value={form.experience_years} onChange={set('experience_years')} />
        </label>
        <label>
          Consultation fee (₹)
          <input type="number" min="0" value={form.consultation_fee} onChange={set('consultation_fee')} />
        </label>
      </div>
      <label>
        Short bio
        <textarea rows={2} value={form.bio} onChange={set('bio')} />
      </label>
    </>
  );

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Doctors</h1>
          <p className="muted">The clinic's consulting panel.</p>
        </div>
        <button className="btn" onClick={openAdd}>
          + Add doctor
        </button>
      </div>

      <div className="filters">
        <input
          className="filter-search"
          placeholder="Search by name or specialization…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {doctors && (
          <span className="muted small">
            {filtered.length} of {doctors.length}
          </span>
        )}
      </div>

      <Alert>{error}</Alert>

      {!doctors ? (
        <SkeletonRows n={8} />
      ) : (
        <>
          <div className="card table-card">
            <table>
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Specialization</th>
                  <th>Rating</th>
                  <th>Experience</th>
                  <th>Fee</th>
                  <th>Email</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {slice.map((d) => (
                  <tr key={d.id}>
                    <td className="cell-with-avatar">
                      <Avatar name={d.name} small /> {d.name}
                    </td>
                    <td>{d.specialization}</td>
                    <td>
                      <Stars value={d.avg_rating} count={d.review_count} />
                    </td>
                    <td>{d.experience_years} yrs</td>
                    <td>₹{d.consultation_fee}</td>
                    <td>{d.email}</td>
                    <td>
                      <button className="icon-btn" style={{ width: 30, height: 30 }} title="Edit" onClick={() => openEdit(d)}>
                        <EditIcon />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} total={total} setPage={setPage} />
        </>
      )}

      {adding && (
        <Modal title="Add a doctor" onClose={() => setAdding(false)} wide>
          <form onSubmit={submitAdd} className="form">
            {fields(false)}
            <div className="modal-actions">
              <button className="btn" disabled={busy}>
                {busy ? 'Adding…' : 'Add doctor'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setAdding(false)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit — ${editing.name}`} onClose={() => setEditing(null)} wide>
          <form onSubmit={submitEdit} className="form">
            {fields(true)}
            <div className="modal-actions">
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : 'Save changes'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
