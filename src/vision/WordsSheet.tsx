import { createPortal } from 'react-dom';
import { useEffect, useId, useState, type FormEvent } from 'react';
import type { CardTone, WordStyle } from '../types';

export interface WordsValue { text: string; style: WordStyle; tone?: CardTone }

const MAX = 200;
const STYLES: [WordStyle, string][] = [
  ['strip', 'Paper strip'], ['hand', 'Handwriting'], ['bold', 'Bold'], ['ink', 'Black strip'], ['pink', 'Pink'], ['card', 'Card'],
];
const TONES: [CardTone, string][] = [['sage', 'Sage'], ['dusk', 'Dusk'], ['charcoal', 'Charcoal'], ['blush', 'Blush']];

interface Props {
  /** Present when editing an existing sticker. */
  initial?: WordsValue;
  onSubmit: (v: WordsValue) => void;
  onCancel: () => void;
}

export default function WordsSheet({ initial, onSubmit, onCancel }: Props) {
  const id = useId();
  const [text, setText] = useState(initial?.text ?? '');
  const [style, setStyle] = useState<WordStyle>(initial?.style ?? 'strip');
  const [tone, setTone] = useState<CardTone>(initial?.tone ?? 'sage');
  const ok = text.trim().length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ok) onSubmit({ text: text.trim(), style, tone: style === 'card' ? tone : undefined });
  };

  // Drawn on <body>: the screen's entry animation makes its own layer, which would trap the sheet under the tab bar.
  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="sheet" role="dialog" aria-modal="true" aria-label="Words" onSubmit={submit}>
        <label className="label" htmlFor={id}>Your words</label>
        <textarea id={id} className="input" rows={3} maxLength={MAX} value={text} autoFocus onChange={(e) => setText(e.target.value)} />
        <span className="sub count">{text.length}/{MAX}</span>
        <div className="style-chips" role="radiogroup" aria-label="Style">
          {STYLES.map(([v, name]) => (
            <label key={v} className="style-chip">
              <input type="radio" name={`${id}-style`} value={v} checked={style === v} onChange={() => setStyle(v)} />
              <span className={`sticker ${v}${v === 'card' ? ` tone-${tone}` : ''}`}>{name}</span>
            </label>
          ))}
        </div>
        {style === 'card' && (
          <div className="style-chips tones" role="radiogroup" aria-label="Tone">
            {TONES.map(([v, name]) => (
              <label key={v} className="style-chip">
                <input type="radio" name={`${id}-tone`} value={v} checked={tone === v} onChange={() => setTone(v)} />
                <span className={`swatch tone-${v}`}>{name}</span>
              </label>
            ))}
          </div>
        )}
        <div className="actions">
          <button type="submit" className="btn" disabled={!ok}>{initial ? 'Save' : 'Add'}</button>
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
