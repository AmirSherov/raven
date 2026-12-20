import { useMemo, useState } from 'react';
import { useT } from '../../i18n';
import { COLORS, Err, Field, weekday } from './shared';
import { Icon } from '../../components/Icons';

export const localZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
const zones = () => { try { return Intl.supportedValuesOf('timeZone'); } catch { return ['UTC', 'Asia/Tashkent', 'Europe/Moscow', 'Europe/London', 'America/New_York']; } };

export function ColorPicker({ value, onChange }) {
  return (
    <div className="color-row" role="radiogroup">
      {COLORS.map((c) => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} className={`swatch gc-${c} ${value === c ? 'on' : ''}`} onClick={() => onChange(c)} />)}
    </div>
  );
}

// Weekly timetable: one row per lesson slot.
export function ScheduleEditor({ value, onChange }) {
  const t = useT();
  const upd = (i, patch) => onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div className="sched-edit">
      {value.map((s, i) => (
        <div className="sched-row" key={i}>
          <select className="select" value={s.day} onChange={(e) => upd(i, { day: Number(e.target.value) })} aria-label={t('Day')}>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{weekday(t, d, 'long')}</option>)}
          </select>
          <input className="input" type="time" value={s.start} onChange={(e) => upd(i, { start: e.target.value })} aria-label={t('Start time')} />
          <div className="dur"><input className="input" type="number" min="15" max="480" step="5" value={s.duration} onChange={(e) => upd(i, { duration: Number(e.target.value) || 90 })} aria-label={t('Duration')} /><span>{t('min')}</span></div>
          <button type="button" className="icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={t('Remove')}><Icon.close width="16" height="16" /></button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" disabled={value.length >= 14} onClick={() => onChange([...value, { day: value.length ? (value[value.length - 1].day + 2) % 7 : 0, start: value.length ? value[value.length - 1].start : '18:00', duration: value.length ? value[value.length - 1].duration : 90 }])}>+ {t('Add lesson time')}</button>
    </div>
  );
}

export default function GroupForm({ initial, onSubmit, onCancel, submitLabel }) {
  const t = useT();
  const [f, setF] = useState(() => ({
    name: '', description: '', color: 'gold', schedule: [], timezone: localZone(), meetingUrl: '', ...initial,
    meetingUrl: initial?.meetingUrl || '',
  }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useMemo(() => { const z = zones(); return z.includes(f.timezone) ? z : [f.timezone, ...z]; }, [f.timezone]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    setBusy(true); setErr('');
    try { await onSubmit({ ...f, name: f.name.trim(), meetingUrl: f.meetingUrl.trim() || null }); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Field label={t('Group name')}><input className="input" autoFocus maxLength={80} value={f.name} onChange={set('name')} placeholder={t('e.g. SAT Math · Evening group')} /></Field>
      <Field label={t('Description')}><textarea className="input" rows={2} value={f.description} onChange={set('description')} placeholder={t('Goals, level, what the group covers')} /></Field>
      <Field label={t('Color')}><ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} /></Field>
      <Field label={t('Weekly schedule')} hint={t('Lessons for the next 4 weeks are created automatically from these times.')}>
        <ScheduleEditor value={f.schedule} onChange={(schedule) => setF({ ...f, schedule })} />
      </Field>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label={t('Time zone')}><select className="select" value={f.timezone} onChange={set('timezone')}>{list.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></Field>
        <Field label={t('Lesson link (Zoom, Meet…)')}><input className="input" type="url" value={f.meetingUrl} onChange={set('meetingUrl')} placeholder="https://" /></Field>
      </div>
      <Err>{err}</Err>
      <div className="modal-actions" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onCancel}>{t('Cancel')}</button>
        <button className="btn btn-primary" disabled={busy || !f.name.trim()} onClick={submit}>{submitLabel || t('Save')}</button>
      </div>
    </div>
  );
}
