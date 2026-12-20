// Daily study reminders while Raven is open: a system notification at the chosen time (if allowed)
// plus the in-app "today" banner. Real push when the tab is closed would need a service worker + push server.
import { useEffect } from 'react';
import { todayIso } from './planState';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notificationPermission = () => (notificationsSupported() ? Notification.permission : 'unsupported');
export async function askNotifications() {
  if (!notificationsSupported()) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

const SENT_KEY = 'raven-reminder-sent';

/** Checks every minute; fires once per day after reminderTime when today's plan still has open tasks. */
export function useReminders(plan, t) {
  useEffect(() => {
    const time = plan?.settings?.reminderTime;
    if (!time || !notificationsSupported()) return undefined;
    const check = () => {
      if (Notification.permission !== 'granted') return;
      const today = todayIso();
      if (localStorage.getItem(SENT_KEY) === today) return;
      const [h, m] = time.split(':').map(Number);
      const now = new Date();
      if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
      const open = (plan.tasks || []).filter((x) => x.day === today && x.status === 'todo');
      if (!open.length) return;
      const mins = open.reduce((a, x) => a + x.minutes, 0);
      try {
        const n = new Notification(t('Time to study'), { body: t('{n} tasks left today · about {m} min. Next: {title}', { n: open.length, m: mins, title: t(open[0].title) }), tag: 'raven-daily' });
        n.onclick = () => { window.focus(); window.location.hash = '/plan'; n.close(); };
      } catch { /* some browsers only allow notifications from a service worker */ }
      localStorage.setItem(SENT_KEY, today);
    };
    check();
    const id = setInterval(check, 60000);
    return () => clearInterval(id);
  }, [plan, t]);
}
