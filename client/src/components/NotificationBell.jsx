import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { timeAgo } from './ui.jsx';
import { BellIcon, CalIcon, XIcon, CheckIcon, ClockIcon, StarIcon, RupeeIcon, TrendIcon } from './icons.jsx';

const TYPE_ICON = {
  booking: CalIcon,
  cancellation: XIcon,
  prescription: CheckIcon,
  reminder: ClockIcon,
  review: StarIcon,
  payment: RupeeIcon,
  reschedule: TrendIcon,
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const wrapRef = useRef(null);
  const navigate = useNavigate();

  const load = () => {
    api.get('/notifications').then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const openPanel = () => {
    setOpen(!open);
    if (!open) load();
  };

  const markAll = async () => {
    await api.post('/notifications/read-all', {});
    load();
  };

  const clickItem = async (n) => {
    if (!n.is_read) {
      api.post(`/notifications/${n.id}/read`, {}).then(load).catch(() => {});
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="notif-wrap" ref={wrapRef}>
      <button className="icon-btn" onClick={openPanel} aria-label="Notifications">
        <BellIcon />
        {data.unread > 0 && <span className="badge-dot">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="notif-panel">
          <div className="notif-head">
            <h4>Notifications</h4>
            {data.unread > 0 && (
              <button className="link-btn" onClick={markAll}>
                Mark all read
              </button>
            )}
          </div>
          {data.items.length === 0 ? (
            <div className="notif-empty">You're all caught up.</div>
          ) : (
            data.items.map((n) => {
              const Icon = TYPE_ICON[n.type] || BellIcon;
              return (
                <div key={n.id} className={`notif-item ${n.is_read ? '' : 'unread'}`} onClick={() => clickItem(n)}>
                  <div className={`notif-icon ${n.type}`}>
                    <Icon />
                  </div>
                  <div className="notif-body">
                    <div className="notif-title">{n.title}</div>
                    {n.body && <p className="notif-text">{n.body}</p>}
                    <span className="notif-time">{timeAgo(n.created_at)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
