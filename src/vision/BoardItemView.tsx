import type { CSSProperties } from 'react';
import type { BoardItem } from '../types';
import { useBlobUrl } from '../db/blobs';
import { PICTURE_W, WORDS_MAX_W } from '../lib/board';

export function itemTransform(p: { x: number; y: number; scale: number; rotate: number }): string {
  return `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${p.rotate}deg) scale(${p.scale})`;
}

function Picture({ item }: { item: BoardItem }) {
  const url = useBlobUrl(item.blobId);
  const size = { width: PICTURE_W, height: Math.round(PICTURE_W * (item.aspect ?? 1)) };
  if (!url) return <div className="picture-missing" style={size} />;
  return <img src={url} alt="" draggable={false} {...size} />;
}

export function ItemFace({ item }: { item: BoardItem }) {
  if (item.kind === 'picture') return <Picture item={item} />;
  const style = item.style ?? 'strip';
  const tone = style === 'card' ? ` tone-${item.tone ?? 'sage'}` : '';
  return <div className={`sticker ${style}${tone}`} style={{ maxWidth: WORDS_MAX_W }}>{item.text}</div>;
}

export default function BoardItemView({ item }: { item: BoardItem }) {
  const style: CSSProperties = { transform: itemTransform(item), zIndex: item.z };
  return (
    <div className={`board-item ${item.kind}`} style={style}>
      <ItemFace item={item} />
    </div>
  );
}
