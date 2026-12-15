import { useState, type ReactNode } from 'react';
import { hasPin, verifyPin } from '../lib/pin';

export default function PinGate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => !hasPin());
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);
  if (open) return <>{children}</>;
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
    </form>
  );
}
