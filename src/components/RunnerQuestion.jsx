import { Choices, Passage } from './QuestionView';
import { HighlightPassage } from './SatTools';
import { Icon } from './Icons';
import { useT } from '../i18n';

export default function RunnerQuestion({
  q,
  idx,
  answer,
  answerQ,
  flagged,
  toggleFlag,
  struck,
  strike,
  twoPane,
  showDifficulty,
  highlight,
  id,
  qid,
  tool,
  children,
}) {
  const t = useT();
  return (
    <div className={`runner-body ${twoPane ? '' : 'single'}`}>
      {twoPane && (
        <div className="pane">
          {highlight && q.passage && !q.passageHtml ? (
            <>
              <HighlightPassage text={q.passage} sessionId={id} qid={qid} enabled={tool.hl} />
              {q.table && <Passage q={{ ...q, passage: null }} />}
            </>
          ) : (
            <Passage q={q} />
          )}
        </div>
      )}
      <div className="pane">
        <div className="q-head">
          <div className="q-num">{idx + 1}</div>
          <button className={`btn btn-sm ${flagged ? 'btn-outline' : 'btn-ghost'}`} onClick={toggleFlag}>
            <Icon.flag style={{ width: 14 }} /> {t(flagged ? 'Marked for review' : 'Mark for review')}
          </button>
          {showDifficulty && (
            <div style={{ marginLeft: 'auto' }}>
              <span className={`chip ${q.difficulty}`}>{t(q.difficulty)}</span>
            </div>
          )}
        </div>
        {!twoPane && <Passage q={q} />}
        <p className="q-prompt">{q.prompt}</p>
        <Choices q={q} value={answer} onChange={answerQ} struck={struck} onStrike={q.type !== 'spr' ? strike : null} />
        {children}
      </div>
    </div>
  );
}
