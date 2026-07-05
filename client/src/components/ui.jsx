import { useEffect, useRef, useState } from 'react';
import { CalIcon, ChevronLeft, ChevronRight } from './icons.jsx';

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>;
}

export function PayBadge({ status }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>;
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null;
  return <div className={`alert alert-${kind}`}>{children}</div>;
}

// Deterministic gradient per person, initials on top.
export function Avatar({ name, small }) {
  const clean = (name || '?').replace(/^Dr\.?\s+/i, '');
  const initials = clean
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  let hash = 0;
  for (const ch of clean) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return <div className={`avatar avatar-g${hash % 6} ${small ? 'avatar-sm' : ''}`}>{initials}</div>;
}

export function EmptyState({ icon = null, children }) {
  return (
    <div className="empty-state">
      {icon && (
        <span className="empty-art" aria-hidden>
          {icon}
        </span>
      )}
      {children}
    </div>
  );
}

export function Stars({ value = 0, count = null }) {
  if (!value) return <span className="rating-line">No reviews yet</span>;
  const v = Math.round(value);
  return (
    <span className="rating-line">
      <span className="stars" aria-label={`${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={i <= v ? '' : 'off'}>
            ★
          </span>
        ))}
      </span>
      <span>
        {Number(value).toFixed(1)}
        {count != null ? ` (${count})` : ''}
      </span>
    </span>
  );
}

// Compact rating badge for cards: "★ 4.8 (12)" or a NEW pill for unrated doctors.
export function RatingPill({ value, count }) {
  if (!value) return <span className="rating-pill is-new">NEW</span>;
  return (
    <span className="rating-pill" title={`${value} out of 5 from ${count} review${count === 1 ? '' : 's'}`}>
      <span className="rp-star">★</span> {Number(value).toFixed(1)}
      {count != null && <span className="rp-count">({count})</span>}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="star-input" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= value ? 'on' : ''} role="radio" aria-checked={value === i} onClick={() => onChange(i)}>
          ★
        </span>
      ))}
    </div>
  );
}

export function DateStrip({ value, onChange, days = 14 }) {
  const items = [];
  const base = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    items.push(d);
  }
  return (
    <div className="date-strip">
      {items.map((d) => {
        const iso = d.toLocaleDateString('en-CA');
        return (
          <button key={iso} className={`date-pill ${iso === value ? 'active' : ''}`} onClick={() => onChange(iso)}>
            <span className="dow">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
            <span className="dom">{d.getDate()}</span>
            <span className="mon">{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
          </button>
        );
      })}
    </div>
  );
}

export function SkeletonCards({ n = 6 }) {
  return (
    <div className="card-grid">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skel skel-card" />
      ))}
    </div>
  );
}

export function SkeletonRows({ n = 5 }) {
  return (
    <div>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skel skel-row" />
      ))}
    </div>
  );
}

export function SkeletonTiles({ n = 4 }) {
  return (
    <div className="stat-grid">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skel skel-tile" />
      ))}
    </div>
  );
}

// Animated number for stat tiles.
export function CountUp({ value, prefix = '', suffix = '' }) {
  const [display, setDisplay] = useState(0);
  const target = Number(value) || 0;
  const started = useRef(false);
  useEffect(() => {
    if (started.current && display === target) return;
    started.current = true;
    const t0 = performance.now();
    const dur = 750;
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return (
    <>
      {prefix}
      {display.toLocaleString('en-IN')}
      {suffix}
    </>
  );
}

// Lightweight DOM confetti burst.
export function fireConfetti() {
  const colors = ['#0d9488', '#14b8a6', '#0891b2', '#f59e0b', '#ec4899', '#8b5cf6'];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = `${2 + Math.random() * 1.6}s`;
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 4200);
  }
}

// Simple client-side pagination controls + hook.
export function usePagination(items, pageSize = 15) {
  const [page, setPage] = useState(1);
  const total = Math.max(1, Math.ceil((items?.length || 0) / pageSize));
  const current = Math.min(page, total);
  const slice = (items || []).slice((current - 1) * pageSize, current * pageSize);
  useEffect(() => {
    setPage(1);
  }, [items?.length]);
  return { slice, page: current, total, setPage };
}

export function Pagination({ page, total, setPage }) {
  if (total <= 1) return null;
  return (
    <div className="filters" style={{ justifyContent: 'flex-end', marginTop: '0.9rem', marginBottom: 0 }}>
      <button className="btn btn-outline btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
        <ChevronLeft /> Prev
      </button>
      <span className="muted small">
        Page {page} of {total}
      </span>
      <button className="btn btn-outline btn-sm" disabled={page === total} onClick={() => setPage(page + 1)}>
        Next <ChevronRight />
      </button>
    </div>
  );
}

export function formatDate(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function timeAgo(sqliteUtc) {
  const then = new Date(sqliteUtc.replace(' ', 'T') + 'Z').getTime();
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? 'yesterday' : `${days}d ago`;
}

// Download an .ics calendar file for an appointment.
export function downloadICS(appt) {
  const dt = (date, time) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MediBook//Clinic Appointments//EN',
    'BEGIN:VEVENT',
    `UID:medibook-appt-${appt.id}@medibook.local`,
    `DTSTART:${dt(appt.date, appt.start_time)}`,
    `DTEND:${dt(appt.date, appt.end_time)}`,
    `SUMMARY:Doctor appointment — ${appt.doctor_name}`,
    `DESCRIPTION:${appt.specialization} consultation at MediBook Clinic${appt.reason ? ` — ${appt.reason}` : ''}`,
    'LOCATION:MediBook Clinic',
    'BEGIN:VALARM',
    'TRIGGER:-PT60M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Appointment reminder',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `medibook-appointment-${appt.id}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Download rows as a CSV file.
export function downloadCSV(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Opens a clean print window for prescriptions / receipts.
export function printHTML(title, bodyHtml) {
  const w = window.open('', '_blank', 'width=760,height=900');
  if (!w) return;
  w.document.write(`<!doctype html><html><head><title>${title}</title><style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0b1220; padding: 2rem 2.4rem; }
    .ph-head { display: flex; justify-content: space-between; align-items: center;
      border-bottom: 3px solid #0d9488; padding-bottom: 0.8rem; margin-bottom: 1.2rem; }
    .ph-brand { font-size: 1.5rem; font-weight: 800; color: #0d9488; }
    .ph-sub { color: #64748b; font-size: 0.85rem; }
    h2 { font-size: 1.1rem; margin: 1.2rem 0 0.5rem; }
    table { width: 100%; border-collapse: collapse; margin-top: 0.6rem; }
    th, td { text-align: left; border: 1px solid #d3dae6; padding: 0.5rem 0.7rem; font-size: 0.9rem; }
    th { background: #f4f6fb; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; }
    .row { display: flex; justify-content: space-between; padding: 0.3rem 0; }
    .total { border-top: 2px solid #0b1220; font-weight: 800; font-size: 1.1rem; margin-top: 0.5rem; padding-top: 0.6rem; }
    .foot { margin-top: 2.4rem; color: #8b96a8; font-size: 0.78rem; text-align: center; }
    .sig { margin-top: 3.2rem; text-align: right; }
    .sig .line { display: inline-block; border-top: 1.5px solid #0b1220; padding-top: 4px; min-width: 190px; text-align: center; font-size: 0.85rem; }
  </style></head><body>
    <div class="ph-head">
      <div><div class="ph-brand">+ MediBook Clinic</div>
      <div class="ph-sub">Clinic Appointment &amp; Patient Record Management System</div></div>
      <div class="ph-sub">${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
    </div>
    ${bodyHtml}
    <div class="foot">Generated by MediBook — this is a digitally generated document.</div>
  </body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}

export { CalIcon };
