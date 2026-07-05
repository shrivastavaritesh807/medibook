import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import {
  Alert, Avatar, DateStrip, EmptyState, Modal, Stars, fireConfetti, downloadICS, formatDate,
} from '../../components/ui.jsx';
import { CheckIcon, CalPlusIcon, ClockIcon } from '../../components/icons.jsx';

const todayStr = () => new Date().toLocaleDateString('en-CA');
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function SlotGroups({ slots, selected, onSelect }) {
  const groups = [
    ['Morning', slots.filter((s) => s.start_time < '12:00')],
    ['Afternoon', slots.filter((s) => s.start_time >= '12:00' && s.start_time < '17:00')],
    ['Evening', slots.filter((s) => s.start_time >= '17:00')],
  ].filter(([, list]) => list.length > 0);

  return groups.map(([name, list]) => (
    <div key={name}>
      <div className="slot-group-title">{name}</div>
      <div className="slot-grid">
        {list.map((s) => (
          <button
            key={s.start_time}
            className={`slot ${selected === s.start_time ? 'slot-selected' : ''}`}
            disabled={!s.available}
            onClick={() => onSelect(s.start_time)}
            title={s.available ? `${s.start_time} – ${s.end_time}` : 'Already booked'}
          >
            {s.start_time}
          </button>
        ))}
      </div>
    </div>
  ));
}

function HoursTab({ availability }) {
  if (!availability?.length) return <p className="muted small">No consulting hours published.</p>;
  const byDay = {};
  for (const w of availability) {
    (byDay[w.day_of_week] ||= []).push(`${w.start_time} – ${w.end_time}`);
  }
  return (
    <table className="hours-table">
      <tbody>
        {DAYS.map((d, i) =>
          byDay[i] ? (
            <tr key={d}>
              <td className="hours-day">{d}</td>
              <td>{byDay[i].join('  ·  ')}</td>
            </tr>
          ) : null
        )}
      </tbody>
    </table>
  );
}

export default function DoctorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [tab, setTab] = useState('about');
  const [date, setDate] = useState(todayStr());
  const [slotsInfo, setSlotsInfo] = useState({ slots: [], time_off: false });
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState(null); // the confirmed appointment

  useEffect(() => {
    api.get(`/doctors/${id}`).then(setDoctor).catch((err) => setError(err.message));
    api.get(`/doctors/${id}/reviews`).then(setReviews).catch(() => {});
  }, [id]);

  useEffect(() => {
    setSelected(null);
    api
      .get(`/doctors/${id}/slots?date=${date}`)
      .then(setSlotsInfo)
      .catch((err) => setError(err.message));
  }, [id, date]);

  const book = async () => {
    if (!selected) return;
    setError('');
    setBusy(true);
    try {
      const appt = await api.post('/appointments', {
        doctor_id: Number(id),
        date,
        start_time: selected,
        reason,
      });
      setBooked(appt);
      fireConfetti();
    } catch (err) {
      setError(err.message);
      api.get(`/doctors/${id}/slots?date=${date}`).then(setSlotsInfo).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  if (!doctor) return <div className="page-loading">Loading…</div>;

  return (
    <div className="booking-layout">
      <div className="card">
        <div className="doctor-card-head">
          <Avatar name={doctor.name} />
          <div>
            <h2 style={{ marginBottom: '0.2rem' }}>{doctor.name}</h2>
            <span className="chip-static">{doctor.specialization}</span>
          </div>
        </div>
        <div style={{ margin: '0.7rem 0 0.9rem' }}>
          <Stars value={doctor.avg_rating} count={doctor.review_count} />
        </div>

        <div className="tabs">
          {[
            ['about', 'About'],
            ['hours', 'Hours'],
            ['reviews', `Reviews (${doctor.review_count || 0})`],
          ].map(([key, label]) => (
            <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'about' && (
          <>
            <p className="muted small">{doctor.qualification}</p>
            <p>{doctor.bio}</p>
            <div className="doctor-meta">
              <span>{doctor.experience_years} yrs experience</span>
              <span className="fee">₹{doctor.consultation_fee} / visit</span>
            </div>
          </>
        )}
        {tab === 'hours' && <HoursTab availability={doctor.availability} />}
        {tab === 'reviews' &&
          (reviews.length === 0 ? (
            <p className="muted small">No reviews yet — be the first after your visit.</p>
          ) : (
            <div className="review-list">
              {reviews.map((r, i) => (
                <div className="review-item" key={i} style={i === 0 ? { borderTop: 'none', paddingTop: 0 } : {}}>
                  <div className="rev-head">
                    <span className="rev-name">{r.patient_name}</span>
                    <Stars value={r.rating} />
                  </div>
                  {r.comment && <p>{r.comment}</p>}
                </div>
              ))}
            </div>
          ))}
      </div>

      <div className="card">
        <h3>Book an appointment</h3>
        <Alert>{error}</Alert>

        <span className="label" style={{ marginTop: 0 }}>
          Pick a date
        </span>
        <DateStrip value={date} onChange={setDate} />

        <span className="label">Available slots — {formatDate(date)}</span>
        {slotsInfo.time_off ? (
          <EmptyState icon={<ClockIcon />}>The doctor is on leave on this date. Please pick another day.</EmptyState>
        ) : slotsInfo.slots.length === 0 ? (
          <EmptyState icon={<ClockIcon />}>
            No slots on this date. The doctor may not consult on this day — try another date.
          </EmptyState>
        ) : (
          <SlotGroups slots={slotsInfo.slots} selected={selected} onSelect={setSelected} />
        )}

        <label className="stacked">
          Reason for visit
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Briefly describe your symptoms or reason (optional)"
          />
        </label>

        {selected && (
          <div className="invoice-box" style={{ marginBottom: '1rem' }}>
            <div className="invoice-row">
              <span>
                {formatDate(date)} · {selected}
              </span>
              <span>{doctor.name}</span>
            </div>
            <div className="invoice-row total">
              <span>Consultation fee</span>
              <span>₹{doctor.consultation_fee}</span>
            </div>
            <p className="muted small" style={{ marginTop: '0.4rem' }}>
              Payable at the clinic. A receipt will be available after payment.
            </p>
          </div>
        )}

        <button className="btn btn-block btn-lg" onClick={book} disabled={!selected || busy}>
          {busy ? 'Booking…' : selected ? `Confirm booking for ${selected}` : 'Select a slot to continue'}
        </button>
      </div>

      {booked && (
        <Modal title="Booking confirmed" onClose={() => navigate('/appointments')}>
          <div className="success-pop">
            <div className="success-ring">
              <CheckIcon />
            </div>
            <h2 style={{ marginBottom: '0.2rem' }}>You're all set!</h2>
            <p className="muted">
              {booked.doctor_name} · {formatDate(booked.date)} at {booked.start_time}
            </p>
          </div>
          <div className="invoice-box">
            <div className="invoice-row">
              <span>Appointment</span>
              <span>#{booked.id}</span>
            </div>
            <div className="invoice-row">
              <span>Specialization</span>
              <span>{booked.specialization}</span>
            </div>
            <div className="invoice-row total">
              <span>Fee (payable at clinic)</span>
              <span>₹{booked.amount}</span>
            </div>
          </div>
          <div className="modal-actions">
            <button className="btn" onClick={() => downloadICS(booked)}>
              <CalPlusIcon /> Add to calendar
            </button>
            <button className="btn btn-outline" onClick={() => navigate('/appointments')}>
              View my appointments
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
