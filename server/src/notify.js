import { db } from './db.js';

const insert = db.prepare(
  `INSERT INTO notifications (user_id, type, title, body, link, dedup_key)
   VALUES (?, ?, ?, ?, ?, ?)`
);

// dedupKey (optional) makes the notification idempotent — e.g. an appointment
// reminder is created at most once no matter how often the check runs.
export function notify(userId, type, title, body = null, link = null, dedupKey = null) {
  try {
    insert.run(userId, type, title, body, link, dedupKey);
  } catch (err) {
    if (!String(err.message).includes('UNIQUE')) throw err;
  }
}

export function doctorUserId(doctorId) {
  const row = db.prepare('SELECT user_id FROM doctors WHERE id = ?').get(doctorId);
  return row ? row.user_id : null;
}

// Lazily create "appointment tomorrow" reminders for a user (both roles).
export function createDueReminders(userId, role) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateStr = tomorrow.toLocaleDateString('en-CA');

  let rows = [];
  if (role === 'patient') {
    rows = db
      .prepare(
        `SELECT a.id, a.start_time, du.name AS doctor_name
         FROM appointments a JOIN doctors d ON d.id = a.doctor_id
         JOIN users du ON du.id = d.user_id
         WHERE a.patient_id = ? AND a.date = ? AND a.status = 'BOOKED'`
      )
      .all(userId, dateStr);
    for (const a of rows) {
      notify(
        userId,
        'reminder',
        'Appointment tomorrow',
        `You have an appointment with ${a.doctor_name} tomorrow at ${a.start_time}.`,
        '/appointments',
        `rem-appt-${a.id}`
      );
    }
  } else if (role === 'doctor') {
    const doc = db.prepare('SELECT id FROM doctors WHERE user_id = ?').get(userId);
    if (!doc) return;
    const count = db
      .prepare(
        "SELECT COUNT(*) AS n FROM appointments WHERE doctor_id = ? AND date = ? AND status = 'BOOKED'"
      )
      .get(doc.id, dateStr).n;
    if (count > 0) {
      notify(
        userId,
        'reminder',
        'Schedule for tomorrow',
        `You have ${count} booked appointment${count > 1 ? 's' : ''} tomorrow.`,
        '/doctor',
        `rem-doc-${doc.id}-${dateStr}`
      );
    }
  }
}
