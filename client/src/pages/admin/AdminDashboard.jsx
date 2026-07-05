import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { Alert, CountUp, SkeletonTiles, Stars, formatDate } from '../../components/ui.jsx';
import { UsersIcon, StethIcon, CalIcon, RupeeIcon, TrendIcon, ClockIcon } from '../../components/icons.jsx';

function BarChart({ title, data, labelKey, valueKey, formatLabel }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  return (
    <div className="card">
      <h3>{title}</h3>
      {data.length === 0 ? (
        <p className="muted small">No data yet.</p>
      ) : (
        <div className="bar-chart">
          {data.map((d) => (
            <div
              className="bar-row"
              key={d[labelKey]}
              title={`${formatLabel ? formatLabel(d[labelKey]) : d[labelKey]}: ${d[valueKey]}`}
            >
              <span className="bar-label">{formatLabel ? formatLabel(d[labelKey]) : d[labelKey]}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${(d[valueKey] / max) * 100}%` }} />
              </div>
              <span className="bar-value">{d[valueKey]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Smooth SVG area chart for the last 14 days of bookings.
function AreaChart({ data }) {
  const days = [];
  const byDate = Object.fromEntries(data.map((d) => [d.date, d.count]));
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toLocaleDateString('en-CA');
    days.push({ iso, count: byDate[iso] || 0, label: d.getDate() });
  }
  const W = 760;
  const H = 190;
  const PAD = { l: 14, r: 14, t: 26, b: 24 };
  const max = Math.max(2, ...days.map((d) => d.count));
  const x = (i) => PAD.l + (i * (W - PAD.l - PAD.r)) / (days.length - 1);
  const y = (v) => H - PAD.b - (v / max) * (H - PAD.t - PAD.b);
  const pts = days.map((d, i) => [x(i), y(d.count)]);

  // Catmull-Rom → cubic bezier for a gentle curve.
  let path = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
  }
  const area = `${path} L ${pts[pts.length - 1][0]} ${H - PAD.b} L ${pts[0][0]} ${H - PAD.b} Z`;

  // Selective labels: the peak and the last day.
  const peakIdx = days.reduce((best, d, i) => (d.count > days[best].count ? i : best), 0);
  const labelIdx = new Set([peakIdx, days.length - 1]);

  return (
    <div className="card">
      <h3>Bookings — last 14 days</h3>
      <svg className="area-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bookings per day, last 14 days">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--chart)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#areaFill)" />
        <path d={path} fill="none" stroke="var(--chart)" strokeWidth="2.5" strokeLinecap="round" />
        {days.map((d, i) => (
          <g key={d.iso}>
            <circle className="area-dot" cx={pts[i][0]} cy={pts[i][1]} r={d.count > 0 ? 4 : 2.5}>
              <title>{`${formatDate(d.iso)}: ${d.count} booking${d.count === 1 ? '' : 's'}`}</title>
            </circle>
            {labelIdx.has(i) && d.count > 0 && (
              <text className="area-label" x={pts[i][0]} y={pts[i][1] - 10} textAnchor="middle">
                {d.count}
              </text>
            )}
            {i % 2 === 0 && (
              <text className="area-axis" x={pts[i][0]} y={H - 7} textAnchor="middle">
                {d.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

// Status donut with centre total. Statuses carry their status colours + labels.
function StatusDonut({ byStatus }) {
  const order = [
    ['BOOKED', 'var(--info)'],
    ['COMPLETED', 'var(--success)'],
    ['CANCELLED', 'var(--danger)'],
  ];
  const counts = order.map(([s, color]) => ({
    status: s,
    color,
    count: byStatus.find((r) => r.status === s)?.count || 0,
  }));
  const totalCount = counts.reduce((a, c) => a + c.count, 0) || 1;
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="card">
      <h3>Appointments by status</h3>
      <div className="donut-wrap">
        <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="Appointment status distribution">
          <circle cx="75" cy="75" r={R} fill="none" stroke="var(--bg-soft)" strokeWidth="17" />
          {counts.map((c) => {
            const frac = c.count / totalCount;
            const seg = (
              <circle
                key={c.status}
                cx="75"
                cy="75"
                r={R}
                fill="none"
                stroke={c.color}
                strokeWidth="17"
                strokeDasharray={`${Math.max(0, frac * C - 2)} ${C}`}
                strokeDashoffset={-offset * C}
                strokeLinecap="butt"
                transform="rotate(-90 75 75)"
              >
                <title>{`${c.status}: ${c.count}`}</title>
              </circle>
            );
            offset += frac;
            return seg;
          })}
          <text className="donut-center-num" x="75" y="73" textAnchor="middle">
            {totalCount}
          </text>
          <text className="donut-center-lab" x="75" y="90" textAnchor="middle">
            TOTAL
          </text>
        </svg>
        <div className="donut-legend">
          {counts.map((c) => (
            <div className="donut-legend-item" key={c.status}>
              <span className="dot" style={{ background: c.color }} />
              {c.status} · <b>{c.count}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats').then(setStats).catch((err) => setError(err.message));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!stats)
    return (
      <div>
        <div className="page-head">
          <h1>Clinic dashboard</h1>
        </div>
        <SkeletonTiles n={4} />
        <SkeletonTiles n={4} />
      </div>
    );

  const tiles = [
    { icon: <UsersIcon />, cls: 'blue', value: <CountUp value={stats.totals.patients} />, label: 'Registered patients' },
    { icon: <StethIcon />, cls: '', value: <CountUp value={stats.totals.doctors} />, label: 'Doctors on panel' },
    { icon: <CalIcon />, cls: 'amber', value: <CountUp value={stats.totals.appointments} />, label: 'Total appointments' },
    { icon: <ClockIcon />, cls: 'green', value: <CountUp value={stats.totals.appointments_today} />, label: 'Appointments today' },
  ];
  const moneyTiles = [
    { icon: <RupeeIcon />, cls: 'green', value: <CountUp value={stats.revenue.collected_total} prefix="₹" />, label: 'Revenue collected (total)' },
    { icon: <RupeeIcon />, cls: '', value: <CountUp value={stats.revenue.collected_month} prefix="₹" />, label: 'Collected this month' },
    { icon: <TrendIcon />, cls: 'amber', value: <CountUp value={stats.revenue.outstanding} prefix="₹" />, label: 'Outstanding (unpaid)' },
    { icon: <TrendIcon />, cls: 'blue', value: `${stats.totals.cancellation_rate}%`, label: 'Cancellation rate' },
  ];

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Clinic dashboard</h1>
          <p className="muted">A live overview of patients, doctors, bookings and revenue.</p>
        </div>
      </div>

      <div className="stat-grid">
        {tiles.map((t) => (
          <div className="card stat-tile" key={t.label}>
            <div className={`stat-ico ${t.cls}`}>{t.icon}</div>
            <div className="stat-body">
              <span className="stat-value">{t.value}</span>
              <span className="stat-label">{t.label}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="stat-grid">
        {moneyTiles.map((t) => (
          <div className="card stat-tile" key={t.label}>
            <div className={`stat-ico ${t.cls}`}>{t.icon}</div>
            <div className="stat-body">
              <span className="stat-value">{t.value}</span>
              <span className="stat-label">{t.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: '1.1rem' }}>
        <AreaChart data={stats.trend} />
      </div>

      <div className="chart-grid">
        <StatusDonut byStatus={stats.by_status} />
        <BarChart
          title="Appointments by specialization"
          data={stats.by_specialization.slice(0, 8)}
          labelKey="specialization"
          valueKey="count"
        />
      </div>

      <div className="chart-grid">
        <BarChart
          title="Upcoming booked appointments by date"
          data={stats.upcoming_by_date}
          labelKey="date"
          valueKey="count"
          formatLabel={(d) => formatDate(d)}
        />
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Top doctors</th>
                <th>Specialization</th>
                <th>Appts</th>
                <th>Rating</th>
              </tr>
            </thead>
            <tbody>
              {stats.top_doctors.map((d) => (
                <tr key={d.name}>
                  <td>
                    <strong>{d.name}</strong>
                  </td>
                  <td>{d.specialization}</td>
                  <td>{d.appointments}</td>
                  <td>
                    <Stars value={d.avg_rating} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
