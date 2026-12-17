import { useContext, type CSSProperties } from 'react';
import type { BoardItem } from '../types';
import { useBlobUrl } from '../db/blobs';
import { PICTURE_W, WORDS_MAX_W } from '../lib/board';
import { PageScale } from './usePageScale';
import { useItemGestures } from './useItemGestures';
import { StickerArt, stickerLabel } from './stickers';

export function itemTransform(p: { x: number; y: number; scale: number; rotate: number }): string {
  return `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${p.rotate}deg) scale(${p.scale})`;
}

function Picture({ item }: { item: BoardItem }) {
  const url = useBlobUrl(item.blobId);
  const size = { width: PICTURE_W, height: Math.round(PICTURE_W * (item.aspect ?? 1)) };
  const inner = url ? <img src={url} alt="" draggable={false} {...size} /> : <div className="picture-missing" style={size} />;
  return <div className={`board-photo frame-${item.frame ?? 'none'}`}>{inner}</div>;
}

/** CSS class for a piece; 'sticker' is taken by word pieces, so stickers are 'deco-item'. */
const kindClass = (i: BoardItem) => (i.kind === 'sticker' ? 'deco-item' : i.kind);

export function ItemFace({ item }: { item: BoardItem }) {
  if (item.kind === 'picture') return <Picture item={item} />;
  if (item.kind === 'sticker') return item.sticker ? <StickerArt name={item.sticker} /> : null;
  const style = item.style ?? 'strip';
  const tone = style === 'card' ? ` tone-${item.tone ?? 'sage'}` : '';
  return <div className={`sticker ${style}${tone}`} style={{ maxWidth: WORDS_MAX_W }}>{item.text}</div>;
}

export default function BoardItemView({ item }: { item: BoardItem }) {
  const style: CSSProperties = { transform: itemTransform(item), zIndex: item.z };
  return (
    <div className={`board-item ${kindClass(item)}`} style={style}>
      <ItemFace item={item} />
    </div>
  );
}

interface EditableProps {
  item: BoardItem;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

/** A piece in edit mode: a button she can tap, drag, pinch, nudge with arrow keys or delete. */
export function EditableItem({ item, selected, onSelect, onDelete }: EditableProps) {
  const pageScale = useContext(PageScale);
  const { pose, face, handle } = useItemGestures(item, onSelect, onDelete);
  const style = { transform: itemTransform(pose), zIndex: item.z, '--inv': 1 / (pose.scale * pageScale) } as CSSProperties;
  const name = item.kind === 'picture' ? 'Picture' : item.kind === 'sticker' ? `Sticker: ${stickerLabel(item.sticker)}` : `Words: ${item.text}`;
  return (
    <div className={`board-item ${kindClass(item)} editing${selected ? ' selected' : ''}`} style={style}>
      <button type="button" className="item-face" aria-label={name} aria-pressed={selected} onClick={onSelect} {...face}>
        <ItemFace item={item} />
      </button>
      {selected && <button type="button" className="item-handle" aria-label="Resize or rotate" {...handle} />}
    </div>
  );
}
