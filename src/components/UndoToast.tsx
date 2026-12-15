import { useEffect } from 'react';

interface Props {
  message: string;
  onUndo(): void;
  onClose?(): void;
  ms?: number;
}

export default function UndoToast({ message, onUndo, onClose, ms = 6000 }: Props) {
  useEffect(() => {
    if (!onClose) return;
    const t = setTimeout(onClose, ms);
    return () => clearTimeout(t);
  }, [onClose, ms, message]);
  return (
    <div className="toast" role="status">
      <span>{message}</span>
      <button type="button" onClick={onUndo}>Undo</button>
    </div>
  );
}
