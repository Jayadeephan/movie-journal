const KEY = 'mj-name';

/** Her first name, used only for the greeting on Home. Stored on this device. */
export function getName(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function setName(name: string): void {
  try {
    const v = name.trim();
    if (v) localStorage.setItem(KEY, v);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the greeting simply stays nameless */
  }
}
