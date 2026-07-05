import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useToast } from '../../components/toast.jsx';
import {
  Alert, DateStrip, EmptyState, Modal, PayBadge, SkeletonRows, StarInput,
  StatusBadge, downloadICS, formatDate, printHTML,
} from '../../components/ui.jsx';
import { CalIcon, CalPlusIcon, ClockIcon, PrintIcon } from '../../components/icons.jsx';

const todayStr = () => new Date().toLocaleDateString('en-CA');

export default function MyAppointments() {
  const toast = useToast();
  const [appointments, setAppointments] = useState(null);
  const [error, setError] = useState('');
  const [prescription, setPrescription] = useState(null);
  const [invoice, setInvoice] = useState(null);

  // Reschedule modal state
  const [resched, setResched] = useState(null);
  const [rsDate, setRsDate] = useState(todayStr());
  const [rsSlots, setRsSlots] = useState({ slots: [], time_off: false });
  const [rsSelected, setRsSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  // Review modal state
  const [reviewing, setReviewing] = useState(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  const load = () => {
    api.get('/appointments').then(setAppointments).catch((err) => setError(err.message));
  };
  useEffect(load, []);

  useEffect(() => {
    if (!resched) return;
    setRsSelected(null);
    api
      .get(`/doctors/${resched.doctor_id}/slots?date=${rsDate}`)
      .then(setRsSlots)
      .catch((err) => setError(err.message));
  }, [resched, rsDate]);

  const cancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      await api.patch(`/appointments/${id}/cancel`);
      toast.info('Appointment cancelled.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const submitReschedule = async () => {
    setBusy(true);
    try {
      await api.patch(`/appointments/${resched.id}/reschedule`, { date: rsDate, start_time: rsSelected });
      toast.success(`Rescheduled to ${formatDate(rsDate)} at ${rsSelected}`);
      setResched(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async () => {
    setBusy(true);
    try {
      await api.post(`/appointments/${reviewing.id}/review`, { rating, comment });
      toast.success('Thanks for your feedback!');
      setReviewing(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const viewPrescription = async (id) => {
    try {
      setPrescription(await api.get(`/appointments/${id}/prescription`));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const printPrescription = () => {
    const a = prescription.appointment;
    printHTML(
      'Prescription',
      `<h2>e-Prescription</h2>
       <div class="row"><span><b>Patient:</b> ${a.patient_name}</span><span><b>Date:</b> ${formatDate(a.date)} ${a.start_time}</span></div>
       <div class="row"><span><b>Doctor:</b> ${a.doctor_name} (${a.specialization})</span></div>
       <div class="row"><span><b>Diagnosis:</b> ${prescription.diagnosis}</span></div>
       ${prescription.notes ? `<div class="row"><span><b>Advice:</b> ${prescription.notes}</span></div>` : ''}
       ${
         prescription.items.length
           ? `<table><tr><th>Medicine</th><th>Dosage</th><th>Duration</th><th>Instructions</th></tr>
              ${prescription.items.map((i) => `<tr><td>${i.medicine}</td><td>${i.dosage || ''}</td><td>${i.duration || ''}</td><td>${i.instructions || ''}</td></tr>`).join('')}</table>`
           : ''
       }
       <div class="sig"><span class="line">${a.doctor_name}</span></div>`
    );
  };

  const printReceipt = (a) => {
    printHTML(
      'Receipt',
      `<h2>Payment Receipt</h2>
       <div class="row"><span>Receipt for appointment #${a.id}</span><span>${a.payment_status}</span></div>
       <div class="row"><span><b>Patient:</b> ${a.patient_name}</span></div>
       <div class="row"><span><b>Doctor:</b> ${a.doctor_name} (${a.specialization})</span></div>
       <div class="row"><span><b>Visit:</b> ${formatDate(a.date)}, ${a.start_time} – ${a.end_time}</span></div>
       <div class="row total"><span>Consultation fee</span><span>₹${a.amount}</span></div>`
    );
  };

  if (!appointments) {
    return (
      <div>
        <div className="page-head">
          <h1>My appointments</h1>
        </div>
        <SkeletonRows n={6} />
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>My appointments</h1>
          <p className="muted">Your upcoming and past visits, prescriptions and receipts.</p>
        </div>
        <Link className="btn" to="/">
          + Book new
        </Link>
      </div>

      <Alert>{error}</Alert>

      {appointments.length === 0 ? (
        <EmptyState icon={<CalIcon />}>
          You have no appointments yet. <Link to="/">Find a doctor</Link> to book your first one.
        </EmptyState>
      ) : (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Date & time</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.doctor_name}</strong>
                    <div className="muted small">{a.specialization}</div>
                  </td>
                  <td>
                    {formatDate(a.date)}
                    <div className="muted small">
                      {a.start_time} – {a.end_time}
                      {a.rescheduled_count > 0 && ' · rescheduled'}
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                  <td>
                    {a.status !== 'CANCELLED' ? (
                      <span
                        style={{ cursor: 'pointer' }}
                        onClick={() => setInvoice(a)}
                        title="View invoice / receipt"
                      >
                        <PayBadge status={a.payment_status} /> <span className="muted small">₹{a.amount}</span>
                      </span>
                    ) : (
                      <span className="muted small">—</span>
                    )}
                  </td>
                  <td className="actions">
                    {a.status === 'BOOKED' && (
                      <>
                        <button
                          className="icon-btn"
                          style={{ width: 30, height: 30 }}
                          title="Add to calendar (.ics)"
                          onClick={() => downloadICS(a)}
                        >
                          <CalPlusIcon />
                        </button>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setResched(a);
                            setRsDate(todayStr());
                          }}
                        >
                          Reschedule
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => cancel(a.id)}>
                          Cancel
                        </button>
                      </>
                    )}
                    {a.has_prescription > 0 && (
                      <button className="btn btn-sm" onClick={() => viewPrescription(a.id)}>
                        Prescription
                      </button>
                    )}
                    {a.status === 'COMPLETED' && !a.has_review && (
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setReviewing(a);
                          setRating(0);
                          setComment('');
                        }}
                      >
                        ★ Review
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {prescription && (
        <Modal title="e-Prescription" onClose={() => setPrescription(null)} wide>
          <div className="rx-head">
            <div>
              <strong>{prescription.appointment.doctor_name}</strong>
              <div className="muted small">{prescription.appointment.specialization}</div>
            </div>
            <div className="muted small">
              {formatDate(prescription.appointment.date)} · {prescription.appointment.start_time}
            </div>
          </div>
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
          <div className="modal-actions">
            <button className="btn" onClick={printPrescription}>
              <PrintIcon /> Print / save PDF
            </button>
          </div>
        </Modal>
      )}

      {invoice && (
        <Modal
          title={invoice.payment_status === 'PAID' ? 'Receipt' : 'Invoice'}
          onClose={() => setInvoice(null)}
        >
          <div className="invoice-box">
            <div className="invoice-row">
              <span>Appointment</span>
              <span>#{invoice.id}</span>
            </div>
            <div className="invoice-row">
              <span>Doctor</span>
              <span>{invoice.doctor_name}</span>
            </div>
            <div className="invoice-row">
              <span>Visit</span>
              <span>
                {formatDate(invoice.date)} · {invoice.start_time}
              </span>
            </div>
            <div className="invoice-row">
              <span>Payment status</span>
              <PayBadge status={invoice.payment_status} />
            </div>
            <div className="invoice-row total">
              <span>Consultation fee</span>
              <span>₹{invoice.amount}</span>
            </div>
          </div>
          {invoice.payment_status === 'UNPAID' && (
            <p className="muted small" style={{ marginTop: '0.6rem' }}>
              Payable at the clinic reception. The receipt becomes printable once payment is recorded.
            </p>
          )}
          <div className="modal-actions">
            {invoice.payment_status === 'PAID' && (
              <button className="btn" onClick={() => printReceipt(invoice)}>
                <PrintIcon /> Print receipt
              </button>
            )}
            <button className="btn btn-outline" onClick={() => setInvoice(null)}>
              Close
            </button>
          </div>
        </Modal>
      )}

      {resched && (
        <Modal title={`Reschedule — ${resched.doctor_name}`} onClose={() => setResched(null)} wide>
          <p className="muted small">
            Currently: {formatDate(resched.date)} at {resched.start_time}
          </p>
          <span className="label">Pick a new date</span>
          <DateStrip value={rsDate} onChange={setRsDate} />
          <span className="label">Available slots</span>
          {rsSlots.time_off ? (
            <EmptyState icon={<ClockIcon />}>The doctor is on leave on this date.</EmptyState>
          ) : rsSlots.slots.length === 0 ? (
            <EmptyState icon={<ClockIcon />}>No slots on this date — try another day.</EmptyState>
          ) : (
            <div className="slot-grid">
              {rsSlots.slots.map((s) => (
                <button
                  key={s.start_time}
                  className={`slot ${rsSelected === s.start_time ? 'slot-selected' : ''}`}
                  disabled={!s.available}
                  onClick={() => setRsSelected(s.start_time)}
                >
                  {s.start_time}
                </button>
              ))}
            </div>
          )}
          <div className="modal-actions">
            <button className="btn" onClick={submitReschedule} disabled={!rsSelected || busy}>
              {busy ? 'Moving…' : rsSelected ? `Move to ${rsSelected}` : 'Select a slot'}
            </button>
            <button className="btn btn-outline" onClick={() => setResched(null)}>
              Keep original
            </button>
          </div>
        </Modal>
      )}

      {reviewing && (
        <Modal title={`Rate your visit — ${reviewing.doctor_name}`} onClose={() => setReviewing(null)}>
          <p className="muted small">
            {formatDate(reviewing.date)} · {reviewing.specialization}
          </p>
          <div style={{ textAlign: 'center', margin: '0.8rem 0' }}>
            <StarInput value={rating} onChange={setRating} />
          </div>
          <label className="stacked">
            Your experience (optional)
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What went well? What could be better?"
            />
          </label>
          <div className="modal-actions">
            <button className="btn" onClick={submitReview} disabled={!rating || busy}>
              {busy ? 'Submitting…' : 'Submit review'}
            </button>
            <button className="btn btn-outline" onClick={() => setReviewing(null)}>
              Not now
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
