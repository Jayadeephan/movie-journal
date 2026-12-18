import { parseLocal, todayLocal } from '../lib/dates';

interface Props {
  id: string;
  label: string;
  value: string;
  onChange(v: string): void;
}

function yesterdayLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayLocal(d);
}

/** Today and Yesterday in one tap; the date box picks anything else. */
export default function DateChips({ id, label, value, onChange }: Props) {
  const today = todayLocal();
  const yesterday = yesterdayLocal();
  const other = /^\d{4}-\d{2}-\d{2}$/.test(value) && value !== today && value !== yesterday;
  return (
    <div className="field">
      <label htmlFor={id} className="label">{label}</label>
      <div className="date-row">
        <button type="button" className="quick-day" aria-pressed={value === today} onClick={() => onChange(today)}>Today</button>
        <button type="button" className="quick-day" aria-pressed={value === yesterday} onClick={() => onChange(yesterday)}>Yesterday</button>
        <span className={`date-pick${other ? ' on' : ''}`}>
          <span aria-hidden="true">📅 {other ? parseLocal(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Pick'}</span>
          <input id={id} className="date-input" type="date" value={value} max="9999-12-31" onChange={(e) => onChange(e.target.value)} />
        </span>
      </div>
    </div>
  );
}
