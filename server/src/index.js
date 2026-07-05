import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { runSeed } from './seed.js';
import authRoutes from './routes/auth.js';
import doctorRoutes from './routes/doctors.js';
import appointmentRoutes from './routes/appointments.js';
import adminRoutes from './routes/admin.js';
import notificationRoutes from './routes/notifications.js';
import patientRoutes from './routes/patients.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Fresh database (first run / new cloud deployment / ephemeral disk):
// populate the demo clinic automatically so the app is never empty.
if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
  console.log('Empty database detected — seeding demo data…');
  runSeed();
}

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/patients', patientRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', app: 'MediBook' }));

// Serve the built React client, with SPA fallback.
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// Central error handler.
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 4000;
const server = app.listen(PORT, () => {
  console.log(`MediBook server running at http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log('');
    console.log(`MediBook is ALREADY running at http://localhost:${PORT} — just open that URL.`);
    console.log('(To restart it, close the other MediBook window first, or run:');
    console.log(`   npx kill-port ${PORT}   and then   npm start)`);
    process.exit(0);
  }
  throw err;
});
