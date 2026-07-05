# MediBook — Clinic Appointment & Patient Record Management System

MCA Major Project (23ONMCR-753) — Centre for Distance & Online Education, Chandigarh University.

MediBook digitises a multi-doctor clinic end to end: patients find doctors and book
live slots online, doctors run their practice (consultations, e-prescriptions,
payments, leave), and the administrator watches the whole clinic on an analytics
dashboard — all in a polished light/dark interface with an in-app notification
centre.

## Tech stack

| Layer     | Technology                                            |
| --------- | ----------------------------------------------------- |
| Frontend  | React 18, React Router 6, Vite, CSS3 design system (light + dark) |
| Backend   | Node.js 20, Express 4 (REST API)                      |
| Database  | SQLite — 9 normalised tables (via better-sqlite3)     |
| Auth      | JWT (jsonwebtoken) + bcryptjs hashing                 |

## How to run (demo)

Prerequisite: Node.js 18+ installed.

```
# 1. Install dependencies (first time only)
cd server && npm install
cd ../client && npm install

# 2. Build the frontend (first time / after changes)
cd client && npm run build

# 3. Seed the database with demo data (resets all data)
cd server && npm run seed

# 4. Start the app
cd server && npm start
```

Then open **http://localhost:4000** in a browser.

On Windows you can simply double-click **start.bat** in this folder — it does all
of the above automatically.

## Demo accounts

| Role    | Email                    | Password    |
| ------- | ------------------------ | ----------- |
| Admin   | admin@medibook.com       | Admin@123   |
| Doctor  | doctor@medibook.com  | Doctor@123  |
| Patient | patient@example.com        | Patient@123 |

All seeded doctors share the password `Doctor@123`; all seeded patients share
`Patient@123`.

## Features

- **Patient**: register/login, hero search with specialization chips and live star
  ratings, 14-day date strip with morning/afternoon/evening slot groups, booking
  with fee summary, **reschedule** and cancel, **review completed visits (1–5 stars)**,
  view/print e-prescriptions, view invoices and **print receipts**, notification
  centre with automatic next-day reminders.
- **Doctor**: practice stat tiles (today, week, completed, avg rating), appointment
  list with filters, **patient medical-history timeline**, complete consultations
  with multi-medicine e-prescriptions (atomic), **record fee payments**, weekly
  consulting windows plus **time-off/leave management** that blocks booking.
- **Admin**: dashboard with KPI + **revenue tiles (collected / month / outstanding)**,
  **14-day booking trend chart**, cancellation rate, specialization demand, upcoming
  load, **top doctors with ratings**; add doctors; clinic-wide register with
  payment recording; patient registry with outstanding dues.
- **Platform**: dark mode (persisted), toast feedback, skeleton loading states,
  event-driven in-app notifications (booking / cancellation / reschedule /
  prescription / payment / review / reminders) with database-deduplicated
  reminders, and double-booking prevented at the database level (partial unique
  index on active slots).

## Verification

55 automated end-to-end test cases (auth, roles, slots, booking, double-booking
race, reschedule, leave, prescriptions, payments, reviews, notifications, history,
admin analytics) — **all passing** — plus Playwright browser checks of every
principal screen in both themes.

## Project structure

```
medibook/
├── server/                Express REST API + SQLite database
│   └── src/
│       ├── index.js       App entry — mounts routes, serves built client
│       ├── db.js          Connection + schema (9 tables)
│       ├── seed.js        Demo data seeder
│       ├── auth.js        JWT sign/verify + role middleware
│       ├── slots.js       Slot generation from weekly availability
│       ├── notify.js      Notifications + idempotent reminders
│       └── routes/        auth, doctors, appointments, patients,
│                          notifications, admin
└── client/                React single-page app (Vite)
    └── src/
        ├── pages/         patient/, doctor/, admin/ + Login/Register
        ├── components/    NotificationBell, toasts, skeletons, stars,
        │                  DateStrip, modals, icons
        ├── api.js         fetch wrapper with JWT header
        ├── auth.jsx       Auth context + route guards
        └── styles.css     Design system — light & dark token sets
```
