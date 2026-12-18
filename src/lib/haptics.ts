/** A tiny vibration on Android. iPhone browsers have no vibration, so there it does nothing. */
export function buzz(ms = 10): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not allowed here */
  }
}
