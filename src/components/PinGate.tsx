import { useState, type ReactNode } from 'react';
import { clearPin, hasPin, verifyPin } from '../lib/pin';

export default function PinGate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => !hasPin());
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [confirm, setConfirm] = useState('');
  if (open) return <>{children}</>;

  if (forgot) {
    return (
      <form
        className="pin-gate"
        onSubmit={(e) => {
          e.preventDefault();
          clearPin();
          setOpen(true);
        }}
      >
        <h1>Forgot your PIN?</h1>
        <p className="sub">
          Removing the PIN opens the journal straight away. Nothing in it is deleted, and you can set a new PIN in Settings.
        </p>
        <label htmlFor="pin-reset" className="label">Type RESET to remove the PIN</label>
        <input id="pin-reset" className="input" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <button className="btn" type="submit" disabled={confirm.trim().toUpperCase() !== 'RESET'}>Remove PIN</button>
        <button className="btn ghost" type="button" onClick={() => setForgot(false)}>Back</button>
      </form>
    );
  }

  return (
    <form
      className="pin-gate"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await verifyPin(pin)) setOpen(true);
        else {
          setWrong(true);
          setPin('');
        }
      }}
    >
      <h1>Your journal</h1>
      <label htmlFor="pin-in" className="label">PIN</label>
      <input
        id="pin-in"
        className="input pin-input"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        autoFocus
      />
      {wrong && <p className="sub" role="alert">Try again</p>}
      <button className="btn" type="submit" disabled={pin.length < 4}>Unlock</button>
      <button className="btn ghost" type="button" onClick={() => setForgot(true)}>Forgot PIN?</button>
    </form>
  );
}
