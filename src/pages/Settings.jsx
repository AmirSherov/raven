import { useStore, updateProfile, resetAll, resolveTheme, setTheme } from '../store';
import { useT } from '../i18n';

export default function Settings() {
  const t = useT();
  const p = useStore((s) => s.profile);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t("Settings")}</p>
          <h1 className="title">{t("Your plan")}</h1>
          <p className="subtitle">{t("Your goal, test date, and default test form. Progress is saved in this browser.")}</p>
        </div>
      </div>
      <div className="card" style={{ display: 'grid', gap: 20, maxWidth: 620 }}>
        <div className="field"><label>{t("Name")}</label>
          <input className="input" value={p.name} onChange={(e) => updateProfile({ name: e.target.value })} /></div>
        <div className="field"><label>{t('Goal score')}: {p.goal}</label>
          <input type="range" min="800" max="1600" step="10" value={p.goal} onChange={(e) => updateProfile({ goal: Number(e.target.value) })} style={{ accentColor: 'var(--gold)' }} /></div>
        <div className="field"><label>{t("Test date")}</label>
          <input className="input" type="date" value={p.examDate} onChange={(e) => updateProfile({ examDate: e.target.value })} /></div>
        <div className="field"><label>{t('Language')}</label>
          <div className="seg">
            {[['en', 'English'], ['ru', 'Русский']].map(([v, l]) => (
              <button key={v} className={(p.lang || 'en') === v ? 'on' : ''} onClick={() => updateProfile({ lang: v })}>{l}</button>
            ))}
          </div>
        </div>
        <div className="field"><label>{t('Appearance')}</label>
          <div className="seg">
            {[['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => (
              <button key={v} className={resolveTheme(p) === v ? 'on' : ''} onClick={() => setTheme(v)}>{t(l)}</button>
            ))}
          </div>
        </div>
        <div className="field"><label>{t("Default test form")}</label>
          <div className="seg">
            {[['US', 'US'], ['Asia', 'Asian'], ['all', 'Both']].map(([v, l]) => (
              <button key={v} className={p.region === v ? 'on' : ''} onClick={() => updateProfile({ region: v })}>{t(l)}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 620, marginTop: 16 }}>
        <h3>{t("Reset progress")}</h3>
        <div className="muted" style={{ marginBottom: 12 }}>{t("Deletes all tests, answers, mistakes, streaks, and tutor history in this browser.")}</div>
        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => confirm(t('Delete all progress? This cannot be undone.')) && resetAll()}>{t("Reset everything")}</button>
      </div>
    </div>
  );
}
