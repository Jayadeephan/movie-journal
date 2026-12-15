import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import UndoToast from './UndoToast';

type Show = (message: string, onUndo: () => void) => void;
const Ctx = createContext<Show>(() => {});

/** App-wide undo toast, so it survives navigating away from the screen that deleted something. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; onUndo: () => void; key: number } | null>(null);
  const show = useCallback<Show>((message, onUndo) => setToast({ message, onUndo, key: Date.now() }), []);
  const close = useCallback(() => setToast(null), []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {toast && (
        <UndoToast
          key={toast.key}
          message={toast.message}
          onClose={close}
          onUndo={() => {
            toast.onUndo();
            setToast(null);
          }}
        />
      )}
    </Ctx.Provider>
  );
}

export const useUndoToast = () => useContext(Ctx);
