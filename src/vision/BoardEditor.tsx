import { useCallback, useState, type ChangeEvent } from 'react';
import type { Board, BoardItem, PictureFrame, StickerName } from '../types';
import { addItem, addPage, bringToFront, MAX_PAGES, pageCount, removePage, restoreItem, sendToBack, softDeleteItem, updateItem } from '../db/boards';
import { putBlob } from '../db/blobs';
import { compressImage, imageSize } from '../lib/image';
import { frontZ, newPose } from '../lib/board';
import { useUndoToast } from '../components/toast';
import BoardSpread from './BoardSpread';
import { EditableItem } from './BoardItemView';
import WordsSheet, { type WordsValue } from './WordsSheet';
import StickerSheet from './StickerSheet';

const FRAME_NEXT: Record<PictureFrame, PictureFrame> = { none: 'polaroid', polaroid: 'tape', tape: 'none' };
const FRAME_NAME: Record<PictureFrame, string> = { none: 'Plain', polaroid: 'Polaroid', tape: 'Taped' };

const PHOTO_ERROR = "Couldn't add that photo. Try another.";

interface Props {
  board: Board;
  items: BoardItem[];
  onDone: () => void;
  /** The page to open on, and where to report page turns. */
  start?: number;
  onPage?: (page: number) => void;
}

export default function BoardEditor({ board, items, onDone, start = 0, onPage: report }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(start);
  const [goTo, setGoTo] = useState<{ page: number; n: number } | undefined>();
  const [sheet, setSheet] = useState<{ id?: string; initial?: WordsValue } | null>(null);
  const [error, setError] = useState('');
  const [stickers, setStickers] = useState(false);
  const toast = useUndoToast();
  const sel = items.find((i) => i.id === selected);

  const count = pageCount(board, items);
  const onPage = (p: number) => items.filter((i) => i.page === p);
  const place = (p: number) => ({
    ...newPose(onPage(p).length, Math.random),
    boardId: board.id,
    page: p,
    z: frontZ(onPage(p).map((i) => i.z)),
  });

  const addPicture = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const blob = await compressImage(file, 1200);
      const { w, h } = await imageSize(blob);
      const blobId = await putBlob(blob);
      await addItem({ ...place(page), kind: 'picture', blobId, aspect: h / w, frame: 'polaroid' });
      setError('');
    } catch {
      setError(PHOTO_ERROR);
    }
  };

  const submitWords = async (v: WordsValue) => {
    const id = sheet?.id;
    setSheet(null);
    if (id) await updateItem(id, { text: v.text, style: v.style, tone: v.tone });
    else await addItem({ ...place(page), kind: 'words', ...v });
  };

  const addSticker = async (name: StickerName) => {
    setStickers(false);
    await addItem({ ...place(page), kind: 'sticker', sticker: name });
  };

  const remove = useCallback(
    (id: string) => {
      setSelected(null);
      void softDeleteItem(id);
      toast('Removed from your board', () => void restoreItem(id));
    },
    [toast],
  );

  const moveTo = async (item: BoardItem, to: number) => {
    setSelected(null);
    await updateItem(item.id, { page: to, z: frontZ(onPage(to).map((i) => i.z)) });
  };

  const dropPage = async () => {
    if (onPage(page).length > 0) {
      setError('Move or delete the pieces on this page first.');
      return;
    }
    setError('');
    await removePage(board.id, page);
  };

  const newPage = async () => {
    await addPage(board.id);
    setGoTo({ page: count, n: Date.now() });
  };

  return (
    <>
      <div className="edit-dock">
        {sel && (
          <div className="item-bar" role="toolbar" aria-label="Selected piece">
            <button type="button" className="btn small ghost" onClick={() => void bringToFront(sel.id)}>Bring to front</button>
            <button type="button" className="btn small ghost" onClick={() => void sendToBack(sel.id)}>Send to back</button>
            {count === 2 ? (
              <button type="button" className="btn small ghost" onClick={() => void moveTo(sel, sel.page === 0 ? 1 : 0)}>
                Move to page {sel.page === 0 ? 2 : 1}
              </button>
            ) : (
              <label className="btn small ghost select-btn">
                <span aria-hidden="true">Move to…</span>
                <select aria-label="Move to page" value="" onChange={(e) => void moveTo(sel, Number(e.target.value) - 1)}>
                  <option value="" disabled>Move to page</option>
                  {Array.from({ length: count }, (_, p) => p)
                    .filter((p) => p !== sel.page)
                    .map((p) => <option key={p} value={p + 1}>Page {p + 1}</option>)}
                </select>
              </label>
            )}
            {sel.kind === 'picture' && (
              <button
                type="button"
                className="btn small ghost"
                onClick={() => void updateItem(sel.id, { frame: FRAME_NEXT[sel.frame ?? 'none'] })}
              >
                Frame: {FRAME_NAME[sel.frame ?? 'none']}
              </button>
            )}
            {sel.kind === 'words' && (
              <button
                type="button"
                className="btn small ghost"
                onClick={() => setSheet({ id: sel.id, initial: { text: sel.text ?? '', style: sel.style ?? 'strip', tone: sel.tone } })}
              >
                Edit words
              </button>
            )}
            <button type="button" className="btn small danger" onClick={() => remove(sel.id)}>Delete</button>
          </div>
        )}
        <div className="edit-bar" role="toolbar" aria-label="Edit board">
          <label className="btn small ghost file-btn">
            <span aria-hidden="true">+ Picture</span>
            <input type="file" accept="image/*" aria-label="Add picture" onChange={(e) => void addPicture(e)} />
          </label>
          <button type="button" className="btn small ghost" aria-label="Add words" onClick={() => setSheet({})}>+ Words</button>
          <button type="button" className="btn small ghost" aria-label="Add sticker" onClick={() => setStickers(true)}>+ Sticker</button>
          <button type="button" className="btn small ghost" aria-label="Add page" disabled={count >= MAX_PAGES} onClick={() => void newPage()}>+ Page</button>
          {count > 2 && (
            <button type="button" className="btn small danger" onClick={() => void dropPage()}>Remove page</button>
          )}
          <button type="button" className="btn small" onClick={onDone}>Done</button>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <BoardSpread
        items={items}
        count={count}
        goTo={goTo}
        start={start}
        onPage={(p) => {
          setPage(p);
          setError('');
          report?.(p);
        }}
        onBackground={(p) => {
          setSelected(null);
          setPage(p);
        }}
        renderPage={(p) =>
          onPage(p).map((i) => (
            <EditableItem
              key={i.id}
              item={i}
              selected={i.id === selected}
              onSelect={() => {
                setSelected(i.id);
                setPage(i.page);
              }}
              onDelete={() => remove(i.id)}
            />
          ))
        }
      />
      {stickers && <StickerSheet onPick={(n) => void addSticker(n)} onCancel={() => setStickers(false)} />}
      {sheet && <WordsSheet initial={sheet.initial} onSubmit={(v) => void submitWords(v)} onCancel={() => setSheet(null)} />}
    </>
  );
}
