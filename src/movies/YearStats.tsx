export default function YearStats({ films, inTheatres, topPlace }: { films: number; inTheatres: number; topPlace: string | null }) {
  const tiles = [
    { value: String(films), label: films === 1 ? 'film' : 'films' },
    { value: String(inTheatres), label: 'in theatres' },
    ...(topPlace ? [{ value: topPlace, label: 'your usual spot' }] : []),
  ];
  return (
    <ul className="stats" aria-label="Year in numbers">
      {tiles.map((t) => (
        <li key={t.label}>
          <span className="stat-value">{t.value}</span>
          <span className="stat-label">{t.label}</span>
        </li>
      ))}
    </ul>
  );
}
