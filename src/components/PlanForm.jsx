import { useT } from '../i18n';

export const PLAN_DEFAULTS = { days: [0, 1, 2, 3, 4, 5], minutesPerDay: 45, intensity: 'steady', testEvery: 2, focus: 'balanced', reminderTime: '18:00' };

// Upcoming digital SAT dates (US weekend administrations). Check collegeboard.org — dates can change.
const SAT_DATES = ['2027-03-06', '2027-05-01', '2027-06-05', '2027-08-28', '2027-10-02', '2027-11-06', '2027-12-04'];
export const upcomingSatDates = (n = 3) => SAT_DATES.filter((d) => d > new Date().toISOString().slice(0, 10)).slice(0, n);

const weekday = (t, i) => new Date(2024, 0, 1 + i).toLocaleDateString(t.locale, { weekday: 'short' });

function Seg({ value, options, onChange, label }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => <button type="button" key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

/** Weekly load estimate shown live under the form. */
export function weeklyLoad(s) {
  const mins = s.days.length * s.minutesPerDay;
  return { mins, hours: Math.round((mins / 60) * 10) / 10, questions: Math.round(mins / 1.4) };
}

// Availability form: study days, minutes per day, intensity, test cadence, focus, reminder.
export default function PlanForm({ value, onChange, compact }) {
  const t = useT();
  const v = { ...PLAN_DEFAULTS, ...value };
  const set = (patch) => onChange({ ...v, ...patch });
  const toggleDay = (d) => set({ days: v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d].sort() });
  const load = weeklyLoad(v);
  return (
    <div style={{ display: 'grid', gap: compact ? 16 : 22 }}>
      <div className="field">
        <label>{t('Which days can you study?')}</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <button type="button" key={d} className={`day-pill ${v.days.includes(d) ? 'on' : ''}`} aria-pressed={v.days.includes(d)} onClick={() => toggleDay(d)}>{weekday(t, d)}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>{t('Time per study day')}</label>
        <Seg value={v.minutesPerDay} onChange={(x) => set({ minutesPerDay: x })} label={t('Time per study day')}
          options={[[20, t('20 min')], [30, t('30 min')], [45, t('45 min')], [60, t('1 h')], [90, t('1.5 h')], [120, t('2 h')],
            ...([20, 30, 45, 60, 90, 120].includes(v.minutesPerDay) ? [] : [[v.minutesPerDay, v.minutesPerDay + (t.lang === 'ru' ? ' мин' : ' min')]])]} />
      </div>
      <div className="grid g2" style={{ gap: 16 }}>
        <div className="field">
          <label>{t('Intensity')}</label>
          <Seg value={v.intensity} onChange={(x) => set({ intensity: x })} label={t('Intensity')}
            options={[['light', t('Light')], ['steady', t('Steady')], ['intense', t('Intense')]]} />
        </div>
        <div className="field">
          <label>{t('Practice test every')}</label>
          <Seg value={v.testEvery} onChange={(x) => set({ testEvery: x })} label={t('Practice test every')}
            options={[[1, t('week')], [2, t('2 weeks')], [4, t('month')]]} />
        </div>
        <div className="field">
          <label>{t('Focus')}</label>
          <Seg value={v.focus} onChange={(x) => set({ focus: x })} label={t('Focus')}
            options={[['balanced', t('Balanced')], ['rw', t('Reading & Writing')], ['math', t('Math')]]} />
        </div>
        <div className="field">
          <label htmlFor="plan-reminder">{t('Daily reminder')}</label>
          <input id="plan-reminder" className="input" type="time" value={v.reminderTime || ''} onChange={(e) => set({ reminderTime: e.target.value || null })} style={{ maxWidth: 160 }} />
        </div>
      </div>
      <div className="plan-load">
        <b className="tnum">{load.hours} {t('h / week')}</b>
        <span>{t('≈ {q} questions a week across {d} study days', { q: load.questions, d: v.days.length })}</span>
      </div>
    </div>
  );
}
