// Slot generation from a doctor's weekly availability.

export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function toHHMM(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Generate all slots for the given availability windows on a date.
 * @param {Array} windows - availability rows for the date's day_of_week
 * @param {Set<string>} bookedStarts - start_time values already booked
 * @param {string|null} nowHHMM - if the date is today, hide slots earlier than this
 */
export function generateSlots(windows, bookedStarts, nowHHMM = null) {
  const slots = [];
  for (const w of windows) {
    const step = w.slot_minutes || 30;
    for (let t = toMinutes(w.start_time); t + step <= toMinutes(w.end_time); t += step) {
      const start = toHHMM(t);
      if (nowHHMM && start <= nowHHMM) continue;
      slots.push({
        start_time: start,
        end_time: toHHMM(t + step),
        available: !bookedStarts.has(start),
      });
    }
  }
  slots.sort((a, b) => a.start_time.localeCompare(b.start_time));
  return slots;
}
