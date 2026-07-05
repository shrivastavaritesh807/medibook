import { Link } from 'react-router-dom';
import {
  CalIcon, ClockIcon, ShieldIcon, StarIcon, ZapIcon, FileTextIcon, HeartIcon, BellIcon,
} from '../components/icons.jsx';
import { Avatar } from '../components/ui.jsx';

const FEATURES = [
  {
    icon: <CalIcon />,
    title: 'Live slot booking',
    text: 'See every doctor’s real availability on a 14-day strip and book in three clicks. Double-booking is impossible — the database itself refuses it.',
  },
  {
    icon: <ClockIcon />,
    title: 'Reschedule anytime',
    text: 'Plans change. Move your appointment to any free slot without calling the clinic, and the doctor is notified instantly.',
  },
  {
    icon: <FileTextIcon />,
    title: 'e-Prescriptions & receipts',
    text: 'Every diagnosis, medicine, and payment lives in your account forever — printable on a clinic letterhead whenever you need it.',
  },
  {
    icon: <BellIcon />,
    title: 'Smart reminders',
    text: 'Confirmations, prescription alerts, payment receipts, and a nudge the day before your visit — right in the app.',
  },
  {
    icon: <StarIcon />,
    title: 'Real patient reviews',
    text: 'Ratings come only from verified, completed consultations — so five stars actually mean something.',
  },
  {
    icon: <ShieldIcon />,
    title: 'Private & secure',
    text: 'Encrypted passwords, signed sessions, and strict role-based access. Your medical records are visible to you and your doctors — nobody else.',
  },
];

export default function Landing() {
  return (
    <div className="landing">
      {/* Hero */}
      <section className="landing-hero">
        <div className="landing-inner">
          <div>
            <span className="landing-eyebrow">
              <ZapIcon style={{ width: 13, height: 13 }} /> Clinic appointments, reinvented
            </span>
            <h1>
              Healthcare that <span className="accent">runs on time.</span>
            </h1>
            <p className="sub">
              MediBook connects you with the clinic's specialists — search by speciality, compare
              real patient ratings, and book a live slot in seconds. No phone calls. No queues.
            </p>
            <div className="landing-cta">
              <Link className="btn btn-lg" to="/register">
                Book your first visit
              </Link>
              <Link className="btn btn-outline btn-lg" to="/login">
                Sign in
              </Link>
            </div>
            <div className="landing-trust">
              <div className="t">
                <b>25+</b>
                <span>Specialist doctors</span>
              </div>
              <div className="t">
                <b>12</b>
                <span>Specialities</span>
              </div>
              <div className="t">
                <b>24×7</b>
                <span>Online booking</span>
              </div>
            </div>
          </div>

          {/* Mock booking card */}
          <div className="mock" aria-hidden>
            <div className="mock-head">
              <Avatar name="Asha Mehta" />
              <div>
                <h4>Dr. Asha Mehta</h4>
                <span className="rating-line">
                  <span className="stars">★★★★★</span> <span className="muted small">4.9 · General Medicine</span>
                </span>
              </div>
            </div>
            <span className="label" style={{ margin: '0 0 0.4rem' }}>
              Tomorrow — morning
            </span>
            <div className="mock-slots">
              <span className="mock-slot off">09:30</span>
              <span className="mock-slot">10:00</span>
              <span className="mock-slot on">10:30</span>
              <span className="mock-slot">11:00</span>
              <span className="mock-slot">11:30</span>
              <span className="mock-slot off">12:00</span>
              <span className="mock-slot">12:30</span>
              <span className="mock-slot">17:00</span>
            </div>
            <button className="btn btn-block" tabIndex={-1}>
              Confirm booking for 10:30
            </button>
            <div className="mock-float f1">
              <span className="notif-icon prescription">
                <FileTextIcon />
              </span>
              Prescription ready
            </div>
            <div className="mock-float f2">
              <span className="notif-icon reminder">
                <ClockIcon />
              </span>
              Appointment tomorrow, 10:30
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="landing-features">
        <div className="landing-inner">
          <h2 className="center">Everything a modern clinic visit needs</h2>
          <p className="center-sub">
            From finding the right specialist to holding your prescription history forever —
            MediBook covers the whole journey.
          </p>
          <div className="feature-grid">
            {FEATURES.map((f) => (
              <div className="feature-card" key={f.title}>
                <div className="f-ico">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section>
        <div className="landing-inner">
          <h2 className="center">Three steps to your appointment</h2>
          <p className="center-sub">The whole flow takes less than a minute.</p>
          <div className="steps">
            <div className="step">
              <span className="n">1</span>
              <h3>Find your doctor</h3>
              <p>Search by name or speciality and compare experience, fees, and verified patient ratings.</p>
            </div>
            <div className="step">
              <span className="n">2</span>
              <h3>Pick a live slot</h3>
              <p>Choose any date on the strip and tap a free slot — taken and past slots are already greyed out.</p>
            </div>
            <div className="step">
              <span className="n">3</span>
              <h3>Walk in on time</h3>
              <p>Get a confirmation instantly, a reminder the day before, and your e-prescription right after the visit.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA band */}
      <section style={{ paddingTop: 0 }}>
        <div className="landing-band">
          <h2>Skip the phone queue forever</h2>
          <p>Create your free patient account and book your first appointment today.</p>
          <Link className="btn btn-white btn-lg" to="/register">
            Get started — it's free
          </Link>
        </div>
      </section>

      <footer className="landing-footer">
        <HeartIcon style={{ width: 14, height: 14, verticalAlign: '-2px' }} /> MediBook — Clinic
        Appointment & Patient Record Management System · MCA Major Project (23ONMCR-753)
      </footer>
    </div>
  );
}
