import { useEffect, useState } from 'react';

const formatTime = (date) => new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short'
}).format(date);

function SystemBanner() {
  const [now, setNow] = useState(() => new Date());
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const environment = import.meta.env.VITE_APP_ENV || import.meta.env.MODE;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    const updateOnlineStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
    };
  }, []);

  return (
    <div className="system-banner" role="status">
      <span>PulseWorks AI</span>
      <span className="system-banner-divider" aria-hidden="true">·</span>
      <span>{environment}</span>
      <span className="system-banner-divider" aria-hidden="true">·</span>
      <span className={`system-connectivity ${isOnline ? 'is-online' : 'is-offline'}`}>
        {isOnline ? 'Browser online' : 'Offline'}
      </span>
      <time dateTime={now.toISOString()}>{formatTime(now)}</time>
    </div>
  );
}
export default SystemBanner;
