import { Router } from 'express';
import { db } from '../db.js';
import { auth } from '../auth.js';
import { createDueReminders } from '../notify.js';

const router = Router();
router.use(auth());

router.get('/', (req, res) => {
  // Lazily create "tomorrow" reminders on fetch; dedup keys keep it idempotent.
  createDueReminders(req.user.id, req.user.role);
  const items = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user.id);
  const unread = db
    .prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).n;
  res.json({ items, unread });
});

router.post('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

router.post('/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.user.id
  );
  res.json({ ok: true });
});

export default router;
