import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Alert, Avatar, EmptyState, RatingPill, SkeletonCards } from '../../components/ui.jsx';

export default function DoctorList() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState(null);
  const [specializations, setSpecializations] = useState([]);
  const [q, setQ] = useState('');
  const [spec, setSpec] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/doctors/specializations').then(setSpecializations).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (spec) params.set('specialization', spec);
    const t = setTimeout(() => {
      api
        .get(`/doctors?${params}`)
        .then(setDoctors)
        .catch((err) => setError(err.message));
    }, 200);
    return () => clearTimeout(t);
  }, [q, spec]);

  const firstName = (user?.name || '').split(' ')[0];

  return (
    <div>
      <div className="hero">
        <h1>Hi {firstName}, how can we help today?</h1>
        <p>Search our specialists and book a live slot — no phone calls, no waiting.</p>
        <div className="hero-search">
          <input
            placeholder="Search doctors by name or specialization…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search doctors"
          />
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <b>{doctors ? doctors.length : '—'}</b>
            <span>Doctors available</span>
          </div>
          <div className="hero-stat">
            <b>{specializations.length}</b>
            <span>Specializations</span>
          </div>
          <div className="hero-stat">
            <b>24×7</b>
            <span>Online booking</span>
          </div>
        </div>
      </div>

      <div className="chip-row">
        <button className={`chip ${spec === '' ? 'chip-active' : ''}`} onClick={() => setSpec('')}>
          All
        </button>
        {specializations.map((s) => (
          <button key={s} className={`chip ${spec === s ? 'chip-active' : ''}`} onClick={() => setSpec(s)}>
            {s}
          </button>
        ))}
      </div>

      <Alert>{error}</Alert>
      {!doctors ? (
        <SkeletonCards n={6} />
      ) : doctors.length === 0 ? (
        <EmptyState>No doctors match your search. Try a different name or specialization.</EmptyState>
      ) : (
        <div className="card-grid">
          {doctors.map((d, i) => (
            <div className="card doctor-card rise" key={d.id} style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
              <div className="dc-head">
                <Avatar name={d.name} />
                <div className="dc-id">
                  <h3>{d.name}</h3>
                  <span className="chip-static">{d.specialization}</span>
                </div>
                <RatingPill value={d.avg_rating} count={d.review_count} />
              </div>
              <p className="dc-qual" title={d.qualification}>
                {d.qualification}
              </p>
              <div className="dc-foot">
                <span>{d.experience_years} yrs experience</span>
                <span className="dc-fee">
                  ₹{d.consultation_fee} <span>/ visit</span>
                </span>
              </div>
              <Link className="btn btn-block" to={`/doctors/${d.id}`}>
                Book Appointment
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
