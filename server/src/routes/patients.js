import { Router } from 'express';
import { db } from '../db.js';
import { auth } from '../auth.js';

const router = Router();

// Medical history of a patient — visible to clinic staff (doctor/admin).
// Gives a doctor the patient's past diagnoses before/while consulting.
router.get('/:id/history', auth('doctor', 'admin'), (req, res) => {
  const patient = db
    .prepare("SELECT id, name, email, phone, created_at FROM users WHERE id = ? AND role = 'patient'")
    .get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const visits = db
    .prepare(
      `SELECT a.id, a.date, a.start_time, a.reason, a.status,
              du.name AS doctor_name, d.specialization,
              p.diagnosis, p.notes
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN users du ON du.id = d.user_id
       LEFT JOIN prescriptions p ON p.appointment_id = a.id
       WHERE a.patient_id = ? AND a.status = 'COMPLETED'
       ORDER BY a.date DESC, a.start_time DESC`
    )
    .all(patient.id);

  const itemsStmt = db.prepare(
    `SELECT pi.medicine, pi.dosage, pi.duration, pi.instructions
     FROM prescription_items pi
     JOIN prescriptions p ON p.id = pi.prescription_id
     WHERE p.appointment_id = ?`
  );
  for (const v of visits) v.medicines = itemsStmt.all(v.id);

  res.json({ patient, visits });
});

export default router;
