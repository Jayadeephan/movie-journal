import { Link } from 'react-router-dom';
import { boardId, useBoardItems } from '../db/boards';
import { boardWords, pickWords } from '../lib/home';

/** One line from her vision board, the same all day. */
export default function TodayReminder({ year, today }: { year: number; today: string }) {
  const items = useBoardItems(boardId(year));
  const words = items ? pickWords(boardWords(items), today) : null;
  if (!words) return null;
  return (
    <section aria-label="Today's reminder" className="today-reminder">
      <span className="kicker">Today's reminder</span>
      <p className="reminder-words">{words}</p>
      <Link to="/vision" className="reminder-link">See your board</Link>
    </section>
  );
}
