// Daily study reminders while Raven is open: a system notification at the chosen time (if allowed)
// plus the in-app "today" banner. Real push when the tab is closed would need a service worker + push server.
import { useEffect } from 'react';
import { api } from './api';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notificationPermission = () => (notificationsSupported() ? Notification.permission : 'unsupported');
export async function askNotifications() {
  if (!notificationsSupported()) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}



/** Checks every minute; fires once per day after reminderTime when today's plan still has open tasks. */
export function useReminders(plan, t) {
  useEffect(() => {
    const time = plan?.settings?.reminderTime;
    if (!time || !notificationsSupported()) return undefined;
    let active = true;
    const check = async () => {
      if (Notification.permission !== 'granted' || document.hidden) return;
      try {
        const r = await api.post('/plan/reminder');
        if (!active || !r.send) return;
        const n = new Notification(t('Time to study'), { body: t('{n} tasks left today · about {m} min. Next: {title}', { n: r.count, m: r.minutes, title: t(r.title) }), tag: 'raven-daily' });
        n.onclick = () => { window.focus(); window.location.hash = '/plan'; n.close(); };
      } catch { /* Retry at the next interval if offline. */ }
    };
    check();
    const id = setInterval(check, 60000);
    return () => { active = false; clearInterval(id); };
  }, [plan, t]);
}
