export default function YearStats({ films, inTheatres, topPlace, hours = 0, label = 'Year in numbers' }: { films: number; inTheatres: number; topPlace: string | null; hours?: number; label?: string }) {
  const tiles = [
    { value: String(films), label: films === 1 ? 'film' : 'films', text: false },
    { value: String(inTheatres), label: 'in theatres', text: false },
    ...(hours > 0 ? [{ value: String(hours), label: hours === 1 ? 'hour' : 'hours', text: false }] : []),
    ...(topPlace ? [{ value: topPlace, label: 'your usual spot', text: true }] : []),
  ];
  return (
    <ul className="stats" aria-label={label}>
      {tiles.map((t) => (
        <li key={t.label}>
          <span className={t.text ? 'stat-value text' : 'stat-value'}>{t.value}</span>
          <span className="stat-label">{t.label}</span>
        </li>
      ))}
    </ul>
  );
}
