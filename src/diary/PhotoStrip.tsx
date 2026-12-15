import { useBlobUrl } from '../db/blobs';

function Photo({ id, n, onRemove }: { id: string; n: number; onRemove?: () => void }) {
  const url = useBlobUrl(id);
  if (!url) return <div className="photo" />;
  return (
    <div className="photo">
      <img src={url} alt={`Photo ${n}`} />
      {onRemove && (
        <button type="button" className="photo-x" aria-label={`Remove photo ${n}`} onClick={onRemove}>×</button>
      )}
    </div>
  );
}

export default function PhotoStrip({ ids, onRemove }: { ids: string[]; onRemove?: (id: string) => void }) {
  if (ids.length === 0) return null;
  return (
    <div className="photos">
      {ids.map((id, i) => (
        <Photo key={id} id={id} n={i + 1} onRemove={onRemove && (() => onRemove(id))} />
      ))}
    </div>
  );
}
