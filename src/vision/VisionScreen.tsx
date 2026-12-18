import { useState } from 'react';
import type { Board } from '../types';
import { pageCount, startBoard, useBoardItems, useBoards } from '../db/boards';
import { todayLocal } from '../lib/dates';
import { EmptyBoard } from '../components/Illustrations';
import BoardSpread from './BoardSpread';
import BoardEditor from './BoardEditor';

function BoardView({ board, editing, onDone }: { board: Board; editing: boolean; onDone: () => void }) {
  const items = useBoardItems(board.id) ?? [];
  // The page she is on, kept across Edit and Done so neither jumps back to page 1.
  const [at, setAt] = useState(0);
  if (editing) return <BoardEditor board={board} items={items} onDone={onDone} start={at} onPage={setAt} />;
  return <BoardSpread items={items} count={pageCount(board, items)} start={at} onPage={setAt} />;
}

export default function VisionScreen() {
  const boards = useBoards();
  const [picked, setPicked] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  if (!boards) return null;

  const today = todayLocal();
  const thisYear = Number(today.slice(0, 4));
  const december = today.slice(5, 7) === '12';
  const year = picked ?? thisYear;
  const years = [...new Set([thisYear, year, ...boards.map((b) => b.year)])].sort((a, b) => b - a);
  const i = years.indexOf(year);
  const board = boards.find((b) => b.year === year);
  const offerNext = december && year === thisYear && !boards.some((b) => b.year === thisYear + 1);

  const go = (y: number) => {
    setEditing(false);
    setPicked(y);
  };
  const start = async (y: number) => {
    await startBoard(y);
    go(y);
  };

  return (
    <section className={`screen vision${editing ? ' editing' : ''}`}>
      <div className="wall-head">
        <h1>{year} vision board</h1>
        <div className="year-switch">
          <button type="button" className="icon-btn" aria-label="Previous year" disabled={i === years.length - 1} onClick={() => go(years[i + 1])}>‹</button>
          <button type="button" className="icon-btn" aria-label="Next year" disabled={i <= 0} onClick={() => go(years[i - 1])}>›</button>
        </div>
      </div>
      {!editing && (board || offerNext) && (
        <div className="vision-actions">
          {board && <button type="button" className="btn small" onClick={() => setEditing(true)}>Edit</button>}
          {offerNext && (
            <button type="button" className="btn ghost small" onClick={() => void start(thisYear + 1)}>Start your {thisYear + 1} board</button>
          )}
        </div>
      )}
      {board ? (
        <BoardView key={board.id} board={board} editing={editing} onDone={() => setEditing(false)} />
      ) : (
        <div className="empty vision-empty">
          <EmptyBoard />
          <p>Pictures and words for the year you want.</p>
          <button type="button" className="btn" onClick={() => void start(year)}>Start your {year} board</button>
        </div>
      )}
    </section>
  );
}
