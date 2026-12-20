import { useT } from '../../i18n';
import { Icon } from '../../components/Icons';

export function SymbolBox({ name, tone }) {
  const Glyph = Icon[name];
  return (
    <span aria-hidden="true" className="ex-symbol" data-tone={tone}>
      <Glyph />
    </span>
  );
}
export function Status({ value, children }) {
  const t = useT();
  return (
    <span className="ex-status" data-status={value}>
      {children || t(value)}
    </span>
  );
}
export function duration(minutes, t) {
  const h = Math.floor(minutes / 60),
    m = minutes % 60;
  return [h ? h + ' ' + t('hr') : '', m ? m + ' ' + t('min') : ''].filter(Boolean).join(' ') || '—';
}
export function ExamFacts({ data }) {
  const t = useT(),
    mods = data.modules;
  return (
    <div className="ex-facts">
      <span>
        <Icon.practice />
        {t('Questions')} · {mods.reduce((a, x) => a + x.count, 0)}
      </span>
      <span>
        <Icon.clock />
        {duration(Math.ceil(mods.reduce((a, x) => a + x.seconds, 0) / 60), t)}
      </span>
      <span>
        <Icon.bank />
        {t('Modules')} · {mods.filter((m) => m.section !== 'break').length}
      </span>
    </div>
  );
}
export function ModuleTrack({ data }) {
  const t = useT(),
    current = data.phase?.index;
  return (
    <div className="ex-track">
      {data.modules.map((m, i) => {
        const pause = m.section === 'break';
        const num = data.modules.slice(0, i + 1).filter((x) => x.section === m.section).length;
        return (
          <div
            key={i}
            className={pause ? 'is-break' : ''}
            data-step={current === i ? 'current' : current > i ? 'done' : 'next'}
          >
            <b>
              {pause
                ? t('Break')
                : m.section === 'mixed'
                  ? t('Questions')
                  : (m.section === 'rw' ? t('RW') : t('Math')) + ' ' + num}
            </b>
            <small>
              {Math.round(m.seconds / 60) || '<1'} {t('min')}
            </small>
          </div>
        );
      })}
    </div>
  );
}
export function Options({ items, value, change }) {
  const t = useT();
  return (
    <div className="ex-options">
      {items.map(([key, label, hint]) => (
        <button type="button" key={key} aria-pressed={key === value} onClick={() => change(key)}>
          <strong>{t(label)}</strong>
          <small>{t(hint)}</small>
          {key === value && <Icon.check aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
export function Steps({ labels, step, onStep }) {
  const t = useT();
  return (
    <ol className="ex-steps">
      {labels.map((label, i) => (
        <li key={label} aria-current={step === i ? 'step' : undefined} className={step >= i ? 'active' : ''}>
          <button disabled={!onStep || i >= step} onClick={() => onStep?.(i)}>
            <span>{i < step ? <Icon.check /> : i + 1}</span>
            {t(label)}
          </button>
        </li>
      ))}
    </ol>
  );
}
