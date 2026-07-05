import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { db } from './db.js';

// ---------------------------------------------------------------------------
// Deterministic PRNG so every reseed produces the same believable clinic.
// ---------------------------------------------------------------------------
let rngState = 20260703;
function rand() {
  rngState |= 0;
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;

// One hash per password — bcrypt is deliberately slow, no need to pay it 90x.
const HASH = {
  admin: bcrypt.hashSync('Admin@123', 10),
  doctor: bcrypt.hashSync('Doctor@123', 10),
  patient: bcrypt.hashSync('Patient@123', 10),
};

const insertUser = db.prepare(
  'INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)'
);
const insertDoctor = db.prepare(
  'INSERT INTO doctors (user_id, specialization, qualification, experience_years, consultation_fee, bio) VALUES (?, ?, ?, ?, ?, ?)'
);
const insertWindow = db.prepare(
  'INSERT INTO availability (doctor_id, day_of_week, start_time, end_time, slot_minutes) VALUES (?, ?, ?, ?, ?)'
);
const insertAppt = db.prepare(
  `INSERT INTO appointments (patient_id, doctor_id, date, start_time, end_time, status, reason, amount, payment_status, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`
);
const insertPrescription = db.prepare(
  'INSERT INTO prescriptions (appointment_id, diagnosis, notes) VALUES (?, ?, ?)'
);
const insertItem = db.prepare(
  'INSERT INTO prescription_items (prescription_id, medicine, dosage, duration, instructions) VALUES (?, ?, ?, ?, ?)'
);
const insertReview = db.prepare(
  'INSERT INTO reviews (appointment_id, doctor_id, patient_id, rating, comment) VALUES (?, ?, ?, ?, ?)'
);
const insertTimeOff = db.prepare(
  'INSERT INTO time_off (doctor_id, start_date, end_date, reason) VALUES (?, ?, ?, ?)'
);
const insertNotification = db.prepare(
  'INSERT INTO notifications (user_id, type, title, body, link, is_read) VALUES (?, ?, ?, ?, ?, ?)'
);

// ---------------------------------------------------------------------------
// Name & content pools
// ---------------------------------------------------------------------------
const FIRST = [
  'Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Reyansh', 'Krishna', 'Ishaan', 'Rohan', 'Kabir', 'Dev',
  'Ananya', 'Diya', 'Ishita', 'Kavya', 'Meera', 'Naina', 'Pooja', 'Riya', 'Sanya', 'Tara',
  'Nikhil', 'Rahul', 'Sameer', 'Varun', 'Yash', 'Neha', 'Priya', 'Shreya', 'Swati', 'Zoya',
  'Manish', 'Deepak', 'Farhan', 'Gaurav', 'Harsh', 'Lakshmi', 'Divya', 'Anjali', 'Ritu', 'Payal',
];
const LAST = [
  'Sharma', 'Verma', 'Gupta', 'Mehta', 'Iyer', 'Nair', 'Reddy', 'Patel', 'Singh', 'Kapoor',
  'Joshi', 'Malhotra', 'Bose', 'Chatterjee', 'Desai', 'Kulkarni', 'Menon', 'Pillai', 'Rao', 'Saxena',
  'Agarwal', 'Bhatt', 'Chopra', 'Das', 'Khan',
];

const SPECS = [
  ['General Medicine', 'MBBS, MD (General Medicine)', [400, 600]],
  ['Cardiology', 'MBBS, MD, DM (Cardiology)', [800, 1200]],
  ['Dermatology', 'MBBS, MD (Dermatology)', [600, 900]],
  ['Orthopedics', 'MBBS, MS (Orthopedics)', [700, 1000]],
  ['Pediatrics', 'MBBS, MD (Pediatrics)', [500, 800]],
  ['ENT', 'MBBS, MS (ENT)', [500, 800]],
  ['Neurology', 'MBBS, MD, DM (Neurology)', [900, 1200]],
  ['Gynecology', 'MBBS, MS (Obstetrics & Gynecology)', [600, 900]],
  ['Ophthalmology', 'MBBS, MS (Ophthalmology)', [500, 800]],
  ['Psychiatry', 'MBBS, MD (Psychiatry)', [700, 1000]],
  ['Dentistry', 'BDS, MDS', [400, 700]],
  ['Gastroenterology', 'MBBS, MD, DM (Gastroenterology)', [800, 1100]],
];

const BIO = (spec, years) =>
  pick([
    `Senior ${spec.toLowerCase()} specialist with ${years} years of clinical experience, known for patient-first, evidence-based care.`,
    `${years} years of practice in ${spec.toLowerCase()}, with special focus on preventive care and long-term patient relationships.`,
    `Experienced ${spec.toLowerCase()} consultant who believes in clear communication and involving patients in every treatment decision.`,
    `Dedicated ${spec.toLowerCase()} practitioner with ${years} years across leading hospitals, now consulting full-time at MediBook Clinic.`,
  ]);

const CONDITIONS = [
  { reason: 'Persistent fever and body ache', dx: 'Viral fever', notes: 'Rest and hydration. Review if fever persists beyond 3 days.', meds: [['Paracetamol 650mg', '1 tablet', '5 days', 'After food, every 8 hours if fever persists'], ['ORS solution', '1 sachet in 1L water', '3 days', 'Sip through the day']] },
  { reason: 'Recurring headache and eye strain', dx: 'Tension-type headache', notes: 'Reduce screen time; sleep hygiene advised.', meds: [['Naproxen 250mg', '1 tablet', '5 days', 'After food, when headache starts']] },
  { reason: 'Skin rash and itching', dx: 'Allergic contact dermatitis', notes: 'Avoid suspected detergent. Use mild soap.', meds: [['Cetirizine 10mg', '1 tablet at night', '7 days', 'May cause mild drowsiness'], ['Mometasone cream 0.1%', 'Thin layer', '7 days', 'Twice daily on affected area']] },
  { reason: 'Chest discomfort on exertion', dx: 'Stable angina — under evaluation', notes: 'ECG normal. TMT scheduled. Avoid strenuous activity until review.', meds: [['Aspirin 75mg', '1 tablet daily', '30 days', 'After lunch'], ['Atorvastatin 10mg', '1 tablet at night', '30 days', '']] },
  { reason: 'Knee pain after morning walks', dx: 'Early osteoarthritis, right knee', notes: 'Quadriceps strengthening exercises advised. Weight management discussed.', meds: [['Glucosamine 750mg', '1 tablet twice daily', '30 days', 'After food'], ['Diclofenac gel 1%', 'Apply locally', '14 days', 'Twice daily']] },
  { reason: 'Child vaccination — booster due', dx: 'Routine immunisation', notes: 'Booster administered. Next dose as per schedule.', meds: [['Paracetamol syrup 250mg/5ml', '5ml if fever', '2 days', 'Only if temperature above 100°F']] },
  { reason: 'Blocked ear and mild pain', dx: 'Impacted ear wax', notes: 'Ear irrigation done. Avoid cotton buds.', meds: [['Soliwax ear drops', '3 drops', '5 days', 'Twice daily, plug ear with cotton']] },
  { reason: 'Acidity and bloating after meals', dx: 'Gastro-esophageal reflux (GERD)', notes: 'Small frequent meals, avoid late dinners and spicy food.', meds: [['Pantoprazole 40mg', '1 tablet', '14 days', 'Before breakfast'], ['Domperidone 10mg', '1 tablet', '7 days', 'Before meals']] },
  { reason: 'Seasonal sneezing and watery eyes', dx: 'Allergic rhinitis', notes: 'Dust avoidance measures discussed.', meds: [['Levocetirizine 5mg', '1 tablet at night', '10 days', ''], ['Fluticasone nasal spray', '2 sprays each nostril', '14 days', 'Morning']] },
  { reason: 'Toothache — lower molar', dx: 'Dental caries with pulpitis', notes: 'Root canal advised; appointment scheduled with dental unit.', meds: [['Amoxicillin 500mg', '1 capsule thrice daily', '5 days', 'Complete the full course'], ['Ketorol DT', '1 tablet', '3 days', 'Only if pain is severe']] },
  { reason: 'Blurred near vision while reading', dx: 'Presbyopia', notes: 'Prescription glasses advised; annual eye check recommended.', meds: [['Carboxymethylcellulose 0.5% drops', '1 drop both eyes', '30 days', 'When eyes feel dry']] },
  { reason: 'Sleep difficulty and low mood', dx: 'Mild anxiety with insomnia', notes: 'Sleep hygiene and breathing exercises discussed. Review in 3 weeks.', meds: [['Melatonin 3mg', '1 tablet', '21 days', '30 minutes before bed']] },
  { reason: 'Irregular menstrual cycle', dx: 'PCOS — initial workup', notes: 'Ultrasound and hormone panel advised. Lifestyle modification discussed.', meds: [['Myo-inositol sachet', '1 sachet daily', '60 days', 'Morning, in water']] },
  { reason: 'Back pain after lifting weights', dx: 'Lumbar muscle strain', notes: 'Hot fomentation; avoid heavy lifting for 2 weeks.', meds: [['Thiocolchicoside 4mg', '1 tablet twice daily', '5 days', 'After food'], ['Volini spray', 'Apply locally', '7 days', 'Thrice daily']] },
  { reason: 'High BP reading at pharmacy camp', dx: 'Stage-1 hypertension — newly detected', notes: 'Home BP diary for 2 weeks. Salt restriction advised.', meds: [['Telmisartan 40mg', '1 tablet daily', '30 days', 'Morning, same time daily']] },
];

const REVIEW_COMMENTS = [
  'Very patient and thorough. Explained everything clearly.',
  'Listened properly and did not rush the consultation.',
  'Accurate diagnosis — I felt better within days.',
  'Friendly staff and the doctor was right on time.',
  'Explained the prescription in simple words. Highly recommend.',
  'Good experience overall, slight wait but worth it.',
  'Very professional and kind. The clinic app made everything easy.',
  'Took time to answer all my questions.',
  'Great with kids — my daughter was completely at ease.',
  'Clear advice and no unnecessary medicines. Rare these days!',
];

const REASONS_BOOKED = [
  'Follow-up consultation', 'Recurring headache', 'Annual health check-up', 'Fever since yesterday',
  'Joint pain follow-up', 'Skin allergy review', 'Second opinion on reports', 'Routine BP check',
  'Stomach pain and acidity', 'Vaccination — next dose', 'Eye irritation', 'Dental cleaning',
];

// ---------------------------------------------------------------------------
// Dates & slots helpers
// ---------------------------------------------------------------------------
const fmt = (d) => d.toLocaleDateString('en-CA');
const addDays = (base, n) => {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
};
const today = new Date();
const todayStr = fmt(today);

function slotsForWindows(windows) {
  const out = [];
  for (const w of windows) {
    const [sh, sm] = w.start_time.split(':').map(Number);
    const [eh, em] = w.end_time.split(':').map(Number);
    for (let t = sh * 60 + sm; t + w.slot_minutes <= eh * 60 + em; t += w.slot_minutes) {
      const hh = String(Math.floor(t / 60)).padStart(2, '0');
      const mm = String(t % 60).padStart(2, '0');
      const t2 = t + w.slot_minutes;
      out.push([`${hh}:${mm}`, `${String(Math.floor(t2 / 60)).padStart(2, '0')}:${String(t2 % 60).padStart(2, '0')}`]);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Seed inside one transaction (fast). Exported so the server can reseed an
// empty database on boot (fresh deployments / ephemeral cloud disks).
// ---------------------------------------------------------------------------
export function runSeed() {
  rngState = 20260703; // reset PRNG so every reseed is identical

  db.exec(`
    DELETE FROM notifications;
    DELETE FROM reviews;
    DELETE FROM prescription_items;
    DELETE FROM prescriptions;
    DELETE FROM appointments;
    DELETE FROM time_off;
    DELETE FROM availability;
    DELETE FROM doctors;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);

const summary = { doctors: 0, patients: 0, appointments: 0, completed: 0, reviews: 0 };

db.transaction(() => {
  // ---- Admin ----
  insertUser.run('Clinic Administrator', 'admin@medibook.com', HASH.admin, 'admin', '9800000001');

  // ---- Doctors: 6 named originals + generated panel (26 total) ----
  const namedDoctors = [
    ['Dr. Asha Mehta', 'doctor@medibook.com', 'General Medicine', 12, 500],
    ['Dr. Rohan Kapoor', 'rohan.kapoor@medibook.com', 'Cardiology', 15, 900],
    ['Dr. Neha Sharma', 'neha.sharma@medibook.com', 'Dermatology', 8, 700],
    ['Dr. Vikram Singh', 'vikram.singh@medibook.com', 'Orthopedics', 10, 800],
    ['Dr. Priya Nair', 'priya.nair@medibook.com', 'Pediatrics', 9, 600],
    ['Dr. Sanjay Verma', 'sanjay.verma@medibook.com', 'ENT', 11, 650],
  ];

  const doctors = []; // { id, userId, name, spec, fee, windowsByDay }
  const usedNames = new Set(namedDoctors.map((d) => d[0]));

  const createDoctor = (name, email, spec, qual, years, fee) => {
    const u = insertUser.run(name, email, HASH.doctor, 'doctor', `98${ri(10000000, 99999999)}`);
    const d = insertDoctor.run(u.lastInsertRowid, spec, qual, years, fee, BIO(spec, years));
    const doctorId = d.lastInsertRowid;

    // Weekly pattern: weekday mornings, most evenings, some Saturdays.
    const slotMin = pick([15, 20, 30, 30, 30]);
    const mornStart = pick(['09:00', '09:30', '10:00']);
    const mornEnd = pick(['12:30', '13:00', '13:30']);
    const hasEvening = chance(0.7);
    const eveStart = pick(['17:00', '17:30', '18:00']);
    const eveEnd = pick(['20:00', '20:30', '21:00']);
    const hasSaturday = chance(0.6);

    const windowsByDay = {};
    for (let day = 1; day <= 5; day++) {
      windowsByDay[day] = [{ start_time: mornStart, end_time: mornEnd, slot_minutes: slotMin }];
      insertWindow.run(doctorId, day, mornStart, mornEnd, slotMin);
      if (hasEvening) {
        windowsByDay[day].push({ start_time: eveStart, end_time: eveEnd, slot_minutes: slotMin });
        insertWindow.run(doctorId, day, eveStart, eveEnd, slotMin);
      }
    }
    if (hasSaturday) {
      windowsByDay[6] = [{ start_time: '10:00', end_time: '13:00', slot_minutes: slotMin }];
      insertWindow.run(doctorId, 6, '10:00', '13:00', slotMin);
    }

    doctors.push({
      id: doctorId, userId: u.lastInsertRowid, name, spec, fee, windowsByDay,
      named: summary.doctors < 6, // the six demo doctors get a kinder crowd
    });
    summary.doctors++;
  };

  for (const [name, email, spec, years, fee] of namedDoctors) {
    const qual = SPECS.find((s) => s[0] === spec)[1];
    createDoctor(name, email, spec, qual, years, fee);
  }
  // Generated doctors — at least one per specialization, then extras.
  let emailSeq = 1;
  const genDoctor = (spec, qual, feeRange) => {
    let name;
    do {
      name = `Dr. ${pick(FIRST)} ${pick(LAST)}`;
    } while (usedNames.has(name));
    usedNames.add(name);
    const email = `doctor${emailSeq++}@medibook.com`;
    createDoctor(name, email, spec, qual, ri(4, 25), Math.round(ri(feeRange[0], feeRange[1]) / 50) * 50);
  };
  for (const [spec, qual, feeRange] of SPECS) {
    if (!namedDoctors.some((d) => d[2] === spec)) genDoctor(spec, qual, feeRange);
  }
  while (doctors.length < 26) {
    const [spec, qual, feeRange] = pick(SPECS);
    genDoctor(spec, qual, feeRange);
  }

  // ---- Patients: 4 named originals + generated (60 total) ----
  const namedPatients = [
    ['Rahul Gupta', 'patient@example.com', '9811111111'],
    ['Sneha Iyer', 'sneha@example.com', '9822222222'],
    ['Amit Joshi', 'amit@example.com', '9833333333'],
    ['Kavita Rao', 'kavita@example.com', '9844444444'],
  ];
  const patients = [];
  for (const [name, email, phone] of namedPatients) {
    const u = insertUser.run(name, email, HASH.patient, 'patient', phone);
    patients.push({ id: u.lastInsertRowid, name });
    summary.patients++;
  }
  const usedPatientNames = new Set(namedPatients.map((p) => p[0]));
  let pSeq = 1;
  while (patients.length < 60) {
    let name;
    do {
      name = `${pick(FIRST)} ${pick(LAST)}`;
    } while (usedPatientNames.has(name));
    usedPatientNames.add(name);
    const u = insertUser.run(name, `patient${pSeq++}@example.com`, HASH.patient, 'patient', `97${ri(10000000, 99999999)}`);
    patients.push({ id: u.lastInsertRowid, name });
    summary.patients++;
  }

  // ---- Time off: a few doctors on upcoming leave ----
  const timeOffByDoctor = {};
  const leaveDoctors = [doctors[3], doctors[8], doctors[15]];
  for (const doc of leaveDoctors) {
    const start = addDays(today, ri(4, 9));
    const end = addDays(start, ri(0, 2));
    insertTimeOff.run(doc.id, fmt(start), fmt(end), pick(['Conference', 'Personal leave', 'Training workshop']));
    timeOffByDoctor[doc.id] = [fmt(start), fmt(end)];
  }
  const isOnLeave = (doc, dateStr) => {
    const range = timeOffByDoctor[doc.id];
    return range && dateStr >= range[0] && dateStr <= range[1];
  };

  // ---- Appointments ----
  const usedSlots = new Set(); // `${doctorId}|${date}|${start}`
  const rahul = patients[0];
  const asha = doctors[0];

  const book = (doc, patient, dateStr, slot, status, payment, condition, reasonText, createdDaysAgo, withReview) => {
    const key = `${doc.id}|${dateStr}|${slot[0]}`;
    if (usedSlots.has(key)) return null;
    usedSlots.add(key);
    const a = insertAppt.run(
      patient.id, doc.id, dateStr, slot[0], slot[1], status,
      reasonText, doc.fee, payment, `-${createdDaysAgo} days`
    );
    summary.appointments++;
    if (status === 'COMPLETED' && condition) {
      const pres = insertPrescription.run(a.lastInsertRowid, condition.dx, condition.notes);
      for (const [med, dose, dur, instr] of condition.meds) {
        insertItem.run(pres.lastInsertRowid, med, dose, dur, instr);
      }
      summary.completed++;
      if (withReview) {
        const rating = doc.named ? pick([4, 5, 5, 5]) : pick([3, 4, 4, 5, 5, 5]);
        insertReview.run(
          a.lastInsertRowid, doc.id, patient.id, rating,
          chance(0.65) ? pick(REVIEW_COMMENTS) : null
        );
        summary.reviews++;
      }
    }
    return a.lastInsertRowid;
  };

  // Past 60 days: a believable daily load.
  for (let daysAgo = 60; daysAgo >= 1; daysAgo--) {
    const d = addDays(today, -daysAgo);
    if (d.getDay() === 0) continue; // clinic closed on Sundays
    const dateStr = fmt(d);
    const load = d.getDay() === 6 ? ri(1, 3) : ri(2, 6);
    for (let k = 0; k < load; k++) {
      const doc = pick(doctors);
      const windows = doc.windowsByDay[d.getDay()];
      if (!windows) continue;
      const slot = pick(slotsForWindows(windows));
      const condition = pick(CONDITIONS);
      const cancelled = chance(0.11);
      book(
        doc, pick(patients), dateStr, slot,
        cancelled ? 'CANCELLED' : 'COMPLETED',
        cancelled ? 'UNPAID' : chance(0.9) ? 'PAID' : 'UNPAID',
        condition, condition.reason, daysAgo, !cancelled && chance(0.65)
      );
    }
  }

  // Rahul's personal story: history + one completed visit still awaiting HIS review.
  {
    const d10 = addDays(today, -10);
    const d10Str = fmt(d10);
    if (d10.getDay() !== 0 && asha.windowsByDay[d10.getDay()]) {
      const slot = slotsForWindows(asha.windowsByDay[d10.getDay()]).find(
        (s) => !usedSlots.has(`${asha.id}|${d10Str}|${s[0]}`)
      );
      if (slot) book(asha, rahul, d10Str, slot, 'COMPLETED', 'PAID', CONDITIONS[0], CONDITIONS[0].reason, 10, true);
    }
    // Completed, paid, NOT yet reviewed — so the demo can submit a live review.
    for (let back = 3; back <= 9; back++) {
      const d = addDays(today, -back);
      if (d.getDay() === 0) continue;
      const doc = doctors[2]; // Dr. Neha Sharma
      const windows = doc.windowsByDay[d.getDay()];
      if (!windows) continue;
      const dateStr = fmt(d);
      const slot = slotsForWindows(windows).find((s) => !usedSlots.has(`${doc.id}|${dateStr}|${s[0]}`));
      if (slot) {
        book(doc, rahul, dateStr, slot, 'COMPLETED', 'PAID', CONDITIONS[2], CONDITIONS[2].reason, back, false);
        break;
      }
    }
  }

  // Upcoming 1–10 days: ~30 booked appointments.
  let upcoming = 0;
  let guard = 0;
  while (upcoming < 30 && guard++ < 500) {
    const offset = ri(1, 10);
    const d = addDays(today, offset);
    if (d.getDay() === 0) continue;
    const doc = pick(doctors);
    const dateStr = fmt(d);
    if (isOnLeave(doc, dateStr)) continue;
    const windows = doc.windowsByDay[d.getDay()];
    if (!windows) continue;
    const slot = pick(slotsForWindows(windows));
    const id = book(
      doc, pick(patients), dateStr, slot, 'BOOKED',
      chance(0.12) ? 'PAID' : 'UNPAID',
      null, pick(REASONS_BOOKED), 0, false
    );
    if (id) upcoming++;
  }

  // Guarantee the demo accounts look busy:
  // Rahul has an upcoming visit with Dr. Asha; Dr. Asha has patients tomorrow.
  {
    let placed = 0;
    for (let offset = 1; offset <= 6 && placed < 2; offset++) {
      const d = addDays(today, offset);
      if (d.getDay() === 0 || isOnLeave(asha, fmt(d))) continue;
      const windows = asha.windowsByDay[d.getDay()];
      if (!windows) continue;
      const dateStr = fmt(d);
      const free = slotsForWindows(windows).filter((s) => !usedSlots.has(`${asha.id}|${dateStr}|${s[0]}`));
      if (!free.length) continue;
      const patient = placed === 0 ? rahul : pick(patients);
      book(asha, patient, dateStr, free[0], 'BOOKED', 'UNPAID', null,
        placed === 0 ? 'Follow-up: fever review' : pick(REASONS_BOOKED), 0, false);
      placed++;
    }
  }

  // ---- A few unread notifications for the demo accounts ----
  insertNotification.run(rahul.id, 'prescription', 'Prescription issued',
    'Dr. Neha Sharma completed your consultation. Your e-prescription is ready.', '/appointments', 0);
  insertNotification.run(rahul.id, 'reminder', 'Appointment coming up',
    'You have an appointment with Dr. Asha Mehta soon. See your appointments for details.', '/appointments', 0);
  insertNotification.run(rahul.id, 'payment', 'Payment recorded',
    'Payment for your recent visit was recorded. Your receipt is available.', '/appointments', 1);
  insertNotification.run(asha.userId, 'booking', 'New appointment',
    'Rahul Gupta booked an upcoming slot with you.', '/doctor', 0);
  insertNotification.run(asha.userId, 'review', 'New review received',
    'A patient rated their recent visit 5/5.', '/doctor', 0);
})();

console.log('Seed complete.');
console.log(`  Doctors      : ${summary.doctors}`);
console.log(`  Patients     : ${summary.patients}`);
console.log(`  Appointments : ${summary.appointments} (${summary.completed} completed, ${summary.reviews} reviews)`);
console.log('Login accounts:');
console.log('  Admin   : admin@medibook.com / Admin@123');
console.log('  Doctor  : doctor@medibook.com / Doctor@123 (same password for all doctors)');
console.log('  Patient : patient@example.com / Patient@123 (same password for all patients)');
}

// Allow `npm run seed` to keep working as a standalone script.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runSeed();
}
