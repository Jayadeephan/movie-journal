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
    expect(r, r).toContain('backwards');
    expect(r, r).not.toMatch(/\bboth\b/);
  }
});
