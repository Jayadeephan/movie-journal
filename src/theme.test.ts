// Vitest blanks CSS imports, so read the stylesheet itself (tests run from the project root).
async function css(): Promise<string> {
  const fsName = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(path: string, enc: string): string };
  return readFileSync('src/theme.css', 'utf8');
}

test('page entrance animations let go when they finish', async () => {
  // A transform animation that is held after it ends pins position:fixed children (the + button,
  // the vision board toolbar) to the page instead of the screen. "backwards" holds only the start.
  const rules = (await css()).split('\n').filter((l) => /\.screen\s*\{|\.screen \{/.test(l) && l.includes('animation:'));
  expect(rules.length).toBeGreaterThanOrEqual(3);
  for (const r of rules) {
    if (/animation:\s*none/.test(r)) continue; // no animation, nothing held
    expect(r, r).toContain('backwards');
    expect(r, r).not.toMatch(/\bboth\b/);
  }
});

test('the area past the page (under the tab bar on iPhone Safari) is painted in the bar colour', async () => {
  const s = await css();
  expect(s).toMatch(/html\s*\{[^}]*background:\s*var\(--bar\)/);
  // The page keeps its own background, at least a screen tall, so long pages are unchanged.
  expect(s).toMatch(/body\s*\{[^}]*min-height:\s*100%/);
});

test('on phones the tab bar is a solid colour, and the page base colour matches it', async () => {
  const s = await css();
  // iPhone Safari tints the strip under a bottom bar only from a solid bar, else from the page colour.
  expect(s).toMatch(/@media \(max-width: 767px\) \{\s*\.tabs, \.tabs::after \{[^}]*background: var\(--bar\)/);
  expect(s).toMatch(/body\s*\{[^}]*background-color:\s*var\(--bar\)/);
});

test('every page is at least as tall as the full screen, so short pages behave like long ones in iPhone Safari', async () => {
  expect(await css()).toMatch(/body\s*\{[^}]*min-height:\s*100lvh/);
});
