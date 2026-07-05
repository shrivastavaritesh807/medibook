import { Router } from 'express';
import { db } from '../db.js';
import { auth } from '../auth.js';
import { generateSlots } from '../slots.js';

const router = Router();

const DOCTOR_SELECT = `
  SELECT d.id, u.name, u.email, u.phone, d.specialization, d.qualification,
         d.experience_years, d.consultation_fee, d.bio,
         (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.doctor_id = d.id) AS avg_rating,
         (SELECT COUNT(*) FROM reviews r WHERE r.doctor_id = d.id) AS review_count
  FROM doctors d JOIN users u ON u.id = d.user_id
`;

function ownDoctor(userId) {
  return db.prepare('SELECT * FROM doctors WHERE user_id = ?').get(userId);
}

router.get('/', auth(), (req, res) => {
  const { specialization, q } = req.query;
  let sql = DOCTOR_SELECT + ' WHERE 1=1';
  const params = [];
  if (specialization) {
    sql += ' AND d.specialization = ?';
    params.push(specialization);
  }
  if (q) {
    sql += ' AND (u.name LIKE ? OR d.specialization LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY u.name';
  res.json(db.prepare(sql).all(...params));
});

router.get('/specializations', auth(), (_req, res) => {
  const rows = db.prepare('SELECT DISTINCT specialization FROM doctors ORDER BY specialization').all();
  res.json(rows.map((r) => r.specialization));
});

// ---- Doctor self-service (must precede /:id routes) ----

router.get('/me/availability', auth('doctor'), (req, res) => {
  const doctor = ownDoctor(req.user.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
  res.json(
    db.prepare('SELECT * FROM availability WHERE doctor_id = ? ORDER BY day_of_week, start_time').all(doctor.id)
  );
});

router.put('/me/availability', auth('doctor'), (req, res) => {
  const doctor = ownDoctor(req.user.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
  const windows = Array.isArray(req.body?.windows) ? req.body.windows : null;
  if (!windows) return res.status(400).json({ error: 'windows array is required' });

  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const w of windows) {
    if (
      !Number.isInteger(w.day_of_week) || w.day_of_week < 0 || w.day_of_week > 6 ||
      !hhmm.test(w.start_time || '') || !hhmm.test(w.end_time || '') ||
      w.start_time >= w.end_time ||
      ![10, 15, 20, 30, 45, 60].includes(w.slot_minutes || 30)
    ) {
      return res.status(400).json({ error: 'Invalid availability window' });
    }
  }

  db.transaction(() => {
    db.prepare('DELETE FROM availability WHERE doctor_id = ?').run(doctor.id);
    const insert = db.prepare(
      'INSERT INTO availability (doctor_id, day_of_week, start_time, end_time, slot_minutes) VALUES (?, ?, ?, ?, ?)'
    );
    for (const w of windows) {
      insert.run(doctor.id, w.day_of_week, w.start_time, w.end_time, w.slot_minutes || 30);
    }
  })();

  res.json(
    db.prepare('SELECT * FROM availability WHERE doctor_id = ? ORDER BY day_of_week, start_time').all(doctor.id)
  );
});

router.get('/me/time-off', auth('doctor'), (req, res) => {
  const doctor = ownDoctor(req.user.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
  res.json(
    db.prepare('SELECT * FROM time_off WHERE doctor_id = ? ORDER BY start_date DESC').all(doctor.id)
  );
});

router.post('/me/time-off', auth('doctor'), (req, res) => {
  const doctor = ownDoctor(req.user.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
  const { start_date, end_date, reason } = req.body || {};
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRe.test(start_date || '') || !dateRe.test(end_date || '') || start_date > end_date) {
    return res.status(400).json({ error: 'Valid start_date and end_date (YYYY-MM-DD) are required' });
  }
  const info = db
    .prepare('INSERT INTO time_off (doctor_id, start_date, end_date, reason) VALUES (?, ?, ?, ?)')
    .run(doctor.id, start_date, end_date, reason || null);
  res.status(201).json(db.prepare('SELECT * FROM time_off WHERE id = ?').get(info.lastInsertRowid));
});

router.delete('/me/time-off/:id', auth('doctor'), (req, res) => {
  const doctor = ownDoctor(req.user.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
  const info = db
    .prepare('DELETE FROM time_off WHERE id = ? AND doctor_id = ?')
    .run(req.params.id, doctor.id);
  if (!info.changes) return res.status(404).json({ error: 'Time-off entry not found' });
  res.json({ ok: true });
});

router.get('/me/stats', auth('doctor'), (req, res) => {
  const doctor = ownDoctor(req.user.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
  const todayStr = new Date().toLocaleDateString('en-CA');
  const weekEnd = new Date();
  weekEnd.setDate(weekEnd.getDate() + 7);
  const weekEndStr = weekEnd.toLocaleDateString('en-CA');
  const one = (sql, ...params) => Object.values(db.prepare(sql).get(...params))[0];
  res.json({
    today: one(
      "SELECT COUNT(*) FROM appointments WHERE doctor_id = ? AND date = ? AND status = 'BOOKED'",
      doctor.id, todayStr
    ),
    upcoming_week: one(
      "SELECT COUNT(*) FROM appointments WHERE doctor_id = ? AND status = 'BOOKED' AND date >= ? AND date <= ?",
      doctor.id, todayStr, weekEndStr
    ),
    completed_total: one(
      "SELECT COUNT(*) FROM appointments WHERE doctor_id = ? AND status = 'COMPLETED'",
      doctor.id
    ),
    avg_rating: one('SELECT ROUND(AVG(rating), 1) FROM reviews WHERE doctor_id = ?', doctor.id),
    review_count: one('SELECT COUNT(*) FROM reviews WHERE doctor_id = ?', doctor.id),
  });
});

// ---- Public doctor views ----

router.get('/:id', auth(), (req, res) => {
  const doctor = db.prepare(DOCTOR_SELECT + ' WHERE d.id = ?').get(req.params.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor not found' });
  doctor.availability = db
    .prepare(
      'SELECT day_of_week, start_time, end_time, slot_minutes FROM availability WHERE doctor_id = ? ORDER BY day_of_week, start_time'
    )
    .all(doctor.id);
  res.json(doctor);
});

router.get('/:id/reviews', auth(), (req, res) => {
  const rows = db
    .prepare(
      `SELECT r.rating, r.comment, r.created_at, u.name AS patient_name
       FROM reviews r JOIN users u ON u.id = r.patient_id
       WHERE r.doctor_id = ? ORDER BY r.created_at DESC LIMIT 20`
    )
    .all(req.params.id);
  res.json(rows);
});

export function isOnTimeOff(doctorId, date) {
  return !!db
    .prepare('SELECT 1 FROM time_off WHERE doctor_id = ? AND ? BETWEEN start_date AND end_date')
    .get(doctorId, date);
}

router.get('/:id/slots', auth(), (req, res) => {
  const { date } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    return res.status(400).json({ error: 'date query param (YYYY-MM-DD) is required' });
  }
  const doctor = db.prepare('SELECT id FROM doctors WHERE id = ?').get(req.params.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

  const today = new Date();
  const todayStr = today.toLocaleDateString('en-CA');
  if (date < todayStr) return res.json({ date, slots: [], time_off: false });
  if (isOnTimeOff(doctor.id, date)) return res.json({ date, slots: [], time_off: true });

  const dayOfWeek = new Date(`${date}T00:00:00`).getDay();
  const windows = db
    .prepare('SELECT * FROM availability WHERE doctor_id = ? AND day_of_week = ?')
    .all(doctor.id, dayOfWeek);

  const booked = db
    .prepare("SELECT start_time FROM appointments WHERE doctor_id = ? AND date = ? AND status = 'BOOKED'")
    .all(doctor.id, date);
  const bookedStarts = new Set(booked.map((b) => b.start_time));

  const nowHHMM =
    date === todayStr
      ? `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`
      : null;

  res.json({ date, slots: generateSlots(windows, bookedStarts, nowHHMM), time_off: false });
});

export default router;
