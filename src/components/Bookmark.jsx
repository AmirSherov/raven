import { useStore, toggleBookmark } from '../store';
import { useT } from '../i18n';
import { Icon } from './Icons';

// Save a question for later (shows in "Saved"). Works anywhere a question is shown.
export default function BookmarkButton({ qid, compact }) {
  const t = useT();
  const on = useStore((s) => !!s.bookmarks[qid]);
  return (
    <button type="button" className={`star-btn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleBookmark(qid)}
      title={on ? t('Remove from saved') : t('Save question')}>
      <Icon.bookmark />{!compact && (on ? t('Saved') : t('Save'))}
    </button>
  );
}
