import { Router } from 'express';
import { db } from '../db.js';
import { auth } from '../auth.js';
import { generateSlots } from '../slots.js';
import { notify, doctorUserId } from '../notify.js';
import { isOnTimeOff } from './doctors.js';

const router = Router();

const APPOINTMENT_SELECT = `
  SELECT a.*, pu.name AS patient_name, pu.phone AS patient_phone,
         du.name AS doctor_name, d.specialization, d.consultation_fee,
         (SELECT COUNT(*) FROM prescriptions p WHERE p.appointment_id = a.id) AS has_prescription,
         (SELECT COUNT(*) FROM reviews r WHERE r.appointment_id = a.id) AS has_review
  FROM appointments a
  JOIN users pu ON pu.id = a.patient_id
  JOIN doctors d ON d.id = a.doctor_id
  JOIN users du ON du.id = d.user_id
`;

function getAppointment(id) {
  return db.prepare(APPOINTMENT_SELECT + ' WHERE a.id = ?').get(id);
}

function doctorIdForUser(userId) {
  const row = db.prepare('SELECT id FROM doctors WHERE user_id = ?').get(userId);
  return row ? row.id : null;
}

function canView(appt, user) {
  if (user.role === 'admin') return true;
  if (user.role === 'patient') return appt.patient_id === user.id;
  if (user.role === 'doctor') return appt.doctor_id === doctorIdForUser(user.id);
  return false;
}

// Validate a requested (date, start_time) against a doctor's availability
// and time off. Returns { error } or { slot }.
function validateSlot(doctorId, date, startTime) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}$/.test(startTime || '')) {
    return { error: 'date (YYYY-MM-DD) and start_time (HH:MM) are required' };
  }
  const todayStr = new Date().toLocaleDateString('en-CA');
  if (date < todayStr) return { error: 'Cannot book an appointment in the past' };
  if (isOnTimeOff(doctorId, date)) return { error: 'The doctor is on leave on this date' };
  const dayOfWeek = new Date(`${date}T00:00:00`).getDay();
  const windows = db
    .prepare('SELECT * FROM availability WHERE doctor_id = ? AND day_of_week = ?')
    .all(doctorId, dayOfWeek);
  const slot = generateSlots(windows, new Set()).find((s) => s.start_time === startTime);
  if (!slot) return { error: "Selected time is outside the doctor's availability" };
  return { slot };
}

router.get('/', auth(), (req, res) => {
  const { date, status } = req.query;
  let sql = APPOINTMENT_SELECT + ' WHERE 1=1';
  const params = [];

  if (req.user.role === 'patient') {
    sql += ' AND a.patient_id = ?';
    params.push(req.user.id);
  } else if (req.user.role === 'doctor') {
    const docId = doctorIdForUser(req.user.id);
    if (!docId) return res.status(404).json({ error: 'Doctor profile not found' });
    sql += ' AND a.doctor_id = ?';
    params.push(docId);
  }
  if (date) {
    sql += ' AND a.date = ?';
    params.push(date);
  }
  if (status) {
    sql += ' AND a.status = ?';
    params.push(status.toUpperCase());
  }
  sql += ' ORDER BY a.date DESC, a.start_time DESC';
  res.json(db.prepare(sql).all(...params));
});

// Book (patient only). Amount is frozen from the doctor's fee at booking time.
router.post('/', auth('patient'), (req, res) => {
  const { doctor_id, date, start_time, reason } = req.body || {};
  const doctor = db
    .prepare('SELECT d.*, u.name AS doctor_name FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.id = ?')
    .get(doctor_id || -1);
  if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

  const check = validateSlot(doctor.id, date, start_time);
  if (check.error) return res.status(400).json({ error: check.error });

  try {
    const info = db
      .prepare(
        `INSERT INTO appointments (patient_id, doctor_id, date, start_time, end_time, status, reason, amount)
         VALUES (?, ?, ?, ?, ?, 'BOOKED', ?, ?)`
      )
      .run(req.user.id, doctor.id, date, start_time, check.slot.end_time, reason || null, doctor.consultation_fee);
    const appt = getAppointment(info.lastInsertRowid);
    notify(req.user.id, 'booking', 'Appointment confirmed',
      `${doctor.doctor_name} on ${date} at ${start_time}.`, '/appointments');
    notify(doctor.user_id, 'booking', 'New appointment',
      `${appt.patient_name} booked ${date} at ${start_time}.`, '/doctor');
    res.status(201).json(appt);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'This slot has just been booked by someone else' });
    }
    throw err;
  }
});

router.get('/:id', auth(), (req, res) => {
  const appt = getAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  if (!canView(appt, req.user)) return res.status(403).json({ error: 'Not allowed' });
  res.json(appt);
});

router.patch('/:id/cancel', auth(), (req, res) => {
  const appt = getAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  if (!canView(appt, req.user)) return res.status(403).json({ error: 'Not allowed' });
  if (appt.status !== 'BOOKED') {
    return res.status(400).json({ error: `Cannot cancel a ${appt.status.toLowerCase()} appointment` });
  }
  db.prepare("UPDATE appointments SET status = 'CANCELLED' WHERE id = ?").run(appt.id);
  if (req.user.role === 'patient') {
    notify(doctorUserId(appt.doctor_id), 'cancellation', 'Appointment cancelled',
      `${appt.patient_name} cancelled ${appt.date} at ${appt.start_time}.`, '/doctor');
  } else {
    notify(appt.patient_id, 'cancellation', 'Appointment cancelled',
      `Your appointment with ${appt.doctor_name} on ${appt.date} at ${appt.start_time} was cancelled by the clinic.`, '/appointments');
  }
  res.json(getAppointment(appt.id));
});

// Reschedule (patient who owns it, while BOOKED).
router.patch('/:id/reschedule', auth('patient'), (req, res) => {
  const appt = getAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  if (appt.patient_id !== req.user.id) return res.status(403).json({ error: 'Not allowed' });
  if (appt.status !== 'BOOKED') {
    return res.status(400).json({ error: `Cannot reschedule a ${appt.status.toLowerCase()} appointment` });
  }
  const { date, start_time } = req.body || {};
  const check = validateSlot(appt.doctor_id, date, start_time);
  if (check.error) return res.status(400).json({ error: check.error });

  try {
    db.prepare(
      `UPDATE appointments SET date = ?, start_time = ?, end_time = ?,
       rescheduled_count = rescheduled_count + 1 WHERE id = ?`
    ).run(date, start_time, check.slot.end_time, appt.id);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'This slot has just been booked by someone else' });
    }
    throw err;
  }
  notify(doctorUserId(appt.doctor_id), 'reschedule', 'Appointment rescheduled',
    `${appt.patient_name} moved ${appt.date} ${appt.start_time} → ${date} ${start_time}.`, '/doctor');
  res.json(getAppointment(appt.id));
});

// Complete with prescription (doctor only).
router.patch('/:id/complete', auth('doctor'), (req, res) => {
  const appt = getAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  if (appt.doctor_id !== doctorIdForUser(req.user.id)) {
    return res.status(403).json({ error: 'Not your appointment' });
  }
  if (appt.status !== 'BOOKED') {
    return res.status(400).json({ error: `Appointment is already ${appt.status.toLowerCase()}` });
  }
  const { diagnosis, notes, items } = req.body || {};
  if (!diagnosis || !diagnosis.trim()) return res.status(400).json({ error: 'Diagnosis is required' });

  db.transaction(() => {
    db.prepare("UPDATE appointments SET status = 'COMPLETED' WHERE id = ?").run(appt.id);
    const p = db
      .prepare('INSERT INTO prescriptions (appointment_id, diagnosis, notes) VALUES (?, ?, ?)')
      .run(appt.id, diagnosis.trim(), notes || null);
    const insertItem = db.prepare(
      'INSERT INTO prescription_items (prescription_id, medicine, dosage, duration, instructions) VALUES (?, ?, ?, ?, ?)'
    );
    for (const item of Array.isArray(items) ? items : []) {
      if (item.medicine && item.medicine.trim()) {
        insertItem.run(p.lastInsertRowid, item.medicine.trim(), item.dosage || null, item.duration || null, item.instructions || null);
      }
    }
  })();
  notify(appt.patient_id, 'prescription', 'Prescription issued',
    `${appt.doctor_name} completed your consultation. Your e-prescription is ready.`, '/appointments');
  res.json(getAppointment(appt.id));
});

// Mark consultation fee as paid (doctor who owns it, or admin).
router.patch('/:id/pay', auth('doctor', 'admin'), (req, res) => {
  const appt = getAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  if (req.user.role === 'doctor' && appt.doctor_id !== doctorIdForUser(req.user.id)) {
    return res.status(403).json({ error: 'Not your appointment' });
  }
  if (appt.status === 'CANCELLED') {
    return res.status(400).json({ error: 'Cannot record payment for a cancelled appointment' });
  }
  if (appt.payment_status === 'PAID') {
    return res.status(400).json({ error: 'Already paid' });
  }
  db.prepare("UPDATE appointments SET payment_status = 'PAID' WHERE id = ?").run(appt.id);
  notify(appt.patient_id, 'payment', 'Payment recorded',
    `Payment of ₹${appt.amount} for your visit on ${appt.date} was recorded. Your receipt is available.`, '/appointments');
  res.json(getAppointment(appt.id));
});

// Review a completed consultation (patient who owns it, once).
router.post('/:id/review', auth('patient'), (req, res) => {
  const appt = getAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  if (appt.patient_id !== req.user.id) return res.status(403).json({ error: 'Not allowed' });
  if (appt.status !== 'COMPLETED') {
    return res.status(400).json({ error: 'Only completed consultations can be reviewed' });
  }
  const { rating, comment } = req.body || {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'rating must be an integer from 1 to 5' });
  }
  try {
    db.prepare(
      'INSERT INTO reviews (appointment_id, doctor_id, patient_id, rating, comment) VALUES (?, ?, ?, ?, ?)'
    ).run(appt.id, appt.doctor_id, req.user.id, rating, (comment || '').trim() || null);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'You have already reviewed this consultation' });
    }
    throw err;
  }
  notify(doctorUserId(appt.doctor_id), 'review', 'New review received',
    `${appt.patient_name} rated their visit ${rating}/5.`, '/doctor');
  res.status(201).json(getAppointment(appt.id));
});

router.get('/:id/prescription', auth(), (req, res) => {
  const appt = getAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  if (!canView(appt, req.user)) return res.status(403).json({ error: 'Not allowed' });
  const prescription = db.prepare('SELECT * FROM prescriptions WHERE appointment_id = ?').get(appt.id);
  if (!prescription) return res.status(404).json({ error: 'No prescription for this appointment' });
  prescription.items = db
    .prepare('SELECT * FROM prescription_items WHERE prescription_id = ?')
    .all(prescription.id);
  prescription.appointment = appt;
  res.json(prescription);
});

export default router;
