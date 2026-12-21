import { useEffect, useState } from 'react';
import { useT } from '../i18n';

let prompt;
const notify = () => window.dispatchEvent(new Event('raven-install'));
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  prompt = event;
  notify();
});
window.addEventListener('appinstalled', () => { prompt = null; notify(); });

export default function Install() {
  const t = useT();
  const [available, setAvailable] = useState(!!prompt);
  useEffect(() => {
    const sync = () => setAvailable(!!prompt);
    window.addEventListener('raven-install', sync);
    return () => window.removeEventListener('raven-install', sync);
  }, []);
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) return null;
  return <section className="card" style={{ maxWidth: 620, marginTop: 16 }}>
    <h3>{t('Install Raven')}</h3>
    {available ? <button className="btn btn-primary" onClick={async () => {
      const request = prompt;
      prompt = null;
      notify();
      await request?.prompt();
    }}>{t('Install Raven')}</button> : <p className="muted">
      {t(window.isSecureContext ? 'On iPhone, use Share → Add to Home Screen. On Android, open the browser menu and choose Install app.' : 'Open Raven over HTTPS to install it on your phone.')}
    </p>}
  </section>;
}
