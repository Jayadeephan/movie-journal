import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { HeartToggle, RatingInput, Stars } from './Rating';

function Harness({ start }: { start?: number }) {
  const [v, setV] = useState<number | undefined>(start);
  return <RatingInput value={v} onChange={setV} />;
}

test('arrow keys move the rating in half stars and it reads out nicely', async () => {
  render(<Harness />);
  const s = screen.getByRole('slider', { name: 'Rating' });
  expect(s).toHaveAttribute('aria-valuetext', 'No rating');
  s.focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
  expect(s).toHaveAttribute('aria-valuenow', '1.5');
  expect(s).toHaveAttribute('aria-valuetext', '1½ stars');
  await userEvent.keyboard('{End}');
  expect(s).toHaveAttribute('aria-valuetext', '5 stars');
  await userEvent.keyboard('{Home}');
  expect(s).toHaveAttribute('aria-valuetext', 'No rating');
});

test('tapping a spot sets that many stars; tapping the same spot again clears it', () => {
  render(<Harness />);
  const s = screen.getByRole('slider', { name: 'Rating' });
  s.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 40, right: 200, bottom: 40, x: 0, y: 0, toJSON() {} });
  fireEvent.pointerDown(s, { clientX: 150, pointerId: 1 }); // 3.75 → rounds up to 4
  fireEvent.pointerUp(s, { clientX: 150, pointerId: 1 });
  expect(s).toHaveAttribute('aria-valuenow', '4');
  fireEvent.pointerDown(s, { clientX: 150, pointerId: 1 });
  fireEvent.pointerUp(s, { clientX: 150, pointerId: 1 });
  expect(s).toHaveAttribute('aria-valuetext', 'No rating');
});

test('quick key presses build on each other even when the saved value lags behind', async () => {
  const seen: (number | undefined)[] = [];
  render(<RatingInput value={undefined} onChange={(n) => seen.push(n)} />);
  const s = screen.getByRole('slider', { name: 'Rating' });
  s.focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
  expect(seen).toEqual([0.5, 1, 1.5]);
  expect(s).toHaveAttribute('aria-valuenow', '1.5');
});

test('the heart toggles', async () => {
  function H() {
    const [on, setOn] = useState(false);
    return <HeartToggle on={on} onChange={setOn} />;
  }
  render(<H />);
  const h = screen.getByRole('button', { name: 'Favourite' });
  expect(h).toHaveAttribute('aria-pressed', 'false');
  await userEvent.click(h);
  expect(h).toHaveAttribute('aria-pressed', 'true');
});

test('read-only stars say the rating', () => {
  render(<Stars value={3.5} />);
  expect(screen.getByRole('img', { name: '3½ stars' })).toBeInTheDocument();
});
