import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { auth } from '../auth.js';
import { runSeed } from '../seed.js';

const router = Router();
router.use(auth('admin'));

// Reset the whole clinic back to the pristine demo dataset (useful on the
// public live demo, where visitors leave test data behind).
router.post('/reset-demo', (_req, res) => {
  runSeed();
  res.json({ ok: true, message: 'Demo data reset complete.' });
});

router.post('/doctors', (req, res) => {
  const {
    name, email, password, phone,
    specialization, qualification, experience_years, consultation_fee, bio,
  } = req.body || {};
  if (!name || !email || !password || !specialization) {
    return res.status(400).json({ error: 'name, email, password and specialization are required' });
  }
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return res.status(409).json({ error: 'An account with this email already exists' });

  const createDoctor = db.transaction(() => {
    const hash = bcrypt.hashSync(password, 10);
    const u = db
      .prepare("INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'doctor', ?)")
      .run(name.trim(), email.trim().toLowerCase(), hash, phone || null);
    const d = db
      .prepare(
        'INSERT INTO doctors (user_id, specialization, qualification, experience_years, consultation_fee, bio) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(u.lastInsertRowid, specialization, qualification || null, experience_years || 0, consultation_fee || 0, bio || null);
    const insertWindow = db.prepare(
      'INSERT INTO availability (doctor_id, day_of_week, start_time, end_time, slot_minutes) VALUES (?, ?, ?, ?, 30)'
    );
    for (let day = 1; day <= 5; day++) insertWindow.run(d.lastInsertRowid, day, '10:00', '13:00');
    return d.lastInsertRowid;
  });

  const doctorId = createDoctor();
  const doctor = db
    .prepare(
      `SELECT d.id, u.name, u.email, u.phone, d.specialization, d.qualification,
              d.experience_years, d.consultation_fee, d.bio
       FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.id = ?`
    )
    .get(doctorId);
  res.status(201).json(doctor);
});

// Edit a doctor's profile (and display name / phone on the linked account).
router.patch('/doctors/:id', (req, res) => {
  const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(req.params.id);
  if (!doctor) return res.status(404).json({ error: 'Doctor not found' });
  const { name, phone, specialization, qualification, experience_years, consultation_fee, bio } = req.body || {};
  if (name !== undefined && !String(name).trim()) {
    return res.status(400).json({ error: 'Name cannot be empty' });
  }
  db.transaction(() => {
    db.prepare(
      `UPDATE doctors SET
         specialization   = COALESCE(?, specialization),
         qualification    = COALESCE(?, qualification),
         experience_years = COALESCE(?, experience_years),
         consultation_fee = COALESCE(?, consultation_fee),
         bio              = COALESCE(?, bio)
       WHERE id = ?`
    ).run(specialization ?? null, qualification ?? null, experience_years ?? null, consultation_fee ?? null, bio ?? null, doctor.id);
    if (name !== undefined || phone !== undefined) {
      db.prepare('UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone) WHERE id = ?')
        .run(name ? String(name).trim() : null, phone ?? null, doctor.user_id);
    }
  })();
  const updated = db
    .prepare(
      `SELECT d.id, u.name, u.email, u.phone, d.specialization, d.qualification,
              d.experience_years, d.consultation_fee, d.bio
       FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.id = ?`
    )
    .get(doctor.id);
  res.json(updated);
});

router.get('/patients', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.created_at,
              COUNT(a.id) AS total_appointments,
              SUM(CASE WHEN a.payment_status = 'UNPAID' AND a.status != 'CANCELLED' THEN a.amount ELSE 0 END) AS outstanding
       FROM users u LEFT JOIN appointments a ON a.patient_id = u.id
       WHERE u.role = 'patient'
       GROUP BY u.id ORDER BY u.name`
    )
    .all();
  res.json(rows);
});

router.get('/stats', (_req, res) => {
  const todayStr = new Date().toLocaleDateString('en-CA');
  const trendStart = new Date();
  trendStart.setDate(trendStart.getDate() - 13);
  const trendStartStr = trendStart.toLocaleDateString('en-CA');
  const monthStart = todayStr.slice(0, 8) + '01';
  const one = (sql, ...params) => Object.values(db.prepare(sql).get(...params))[0];

  const total = one('SELECT COUNT(*) FROM appointments');
  const cancelled = one("SELECT COUNT(*) FROM appointments WHERE status = 'CANCELLED'");

  res.json({
    totals: {
      patients: one("SELECT COUNT(*) FROM users WHERE role = 'patient'"),
      doctors: one('SELECT COUNT(*) FROM doctors'),
      appointments: total,
      appointments_today: one('SELECT COUNT(*) FROM appointments WHERE date = ?', todayStr),
      cancellation_rate: total ? Math.round((cancelled / total) * 100) : 0,
    },
    revenue: {
      collected_total: one("SELECT COALESCE(SUM(amount),0) FROM appointments WHERE payment_status = 'PAID'"),
      collected_month: one(
        "SELECT COALESCE(SUM(amount),0) FROM appointments WHERE payment_status = 'PAID' AND date >= ?",
        monthStart
      ),
      outstanding: one(
        "SELECT COALESCE(SUM(amount),0) FROM appointments WHERE payment_status = 'UNPAID' AND status != 'CANCELLED'"
      ),
    },
    by_status: db.prepare('SELECT status, COUNT(*) AS count FROM appointments GROUP BY status').all(),
    by_specialization: db
      .prepare(
        `SELECT d.specialization, COUNT(a.id) AS count
         FROM appointments a JOIN doctors d ON d.id = a.doctor_id
         GROUP BY d.specialization ORDER BY count DESC`
      )
      .all(),
    trend: db
      .prepare(
        `SELECT date, COUNT(*) AS count FROM appointments
         WHERE date >= ? AND date <= ? GROUP BY date ORDER BY date`
      )
      .all(trendStartStr, todayStr),
    upcoming_by_date: db
      .prepare(
        `SELECT date, COUNT(*) AS count FROM appointments
         WHERE status = 'BOOKED' AND date >= ?
         GROUP BY date ORDER BY date LIMIT 7`
      )
      .all(todayStr),
    top_doctors: db
      .prepare(
        `SELECT du.name, d.specialization,
                COUNT(a.id) AS appointments,
                (SELECT ROUND(AVG(r.rating),1) FROM reviews r WHERE r.doctor_id = d.id) AS avg_rating
         FROM doctors d
         JOIN users du ON du.id = d.user_id
         LEFT JOIN appointments a ON a.doctor_id = d.id
         GROUP BY d.id ORDER BY appointments DESC LIMIT 5`
      )
      .all(),
  });
});

export default router;
