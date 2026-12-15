import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setPin } from '../lib/pin';
import PinGate from './PinGate';

beforeEach(() => localStorage.clear());

test('no PIN set → content shows straight away', () => {
  render(<PinGate><p>SECRET</p></PinGate>);
  expect(screen.getByText('SECRET')).toBeInTheDocument();
});

test('blocks content until the right PIN; wrong PIN says try again', async () => {
  await setPin('2580');
  const u = userEvent.setup();
  render(<PinGate><p>SECRET</p></PinGate>);
  expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  await u.type(screen.getByLabelText('PIN'), '1111');
  await u.click(screen.getByRole('button', { name: 'Unlock' }));
  expect(await screen.findByText('Try again')).toBeInTheDocument();
  await u.clear(screen.getByLabelText('PIN'));
  await u.type(screen.getByLabelText('PIN'), '2580');
  await u.click(screen.getByRole('button', { name: 'Unlock' }));
  expect(await screen.findByText('SECRET')).toBeInTheDocument();
});

test('forgot PIN: typing RESET removes the PIN and opens the journal', async () => {
  const { hasPin } = await import('../lib/pin');
  await setPin('2580');
  const u = userEvent.setup();
  render(<PinGate><p>SECRET</p></PinGate>);
  await u.click(screen.getByRole('button', { name: 'Forgot PIN?' }));
  const remove = screen.getByRole('button', { name: 'Remove PIN' });
  expect(remove).toBeDisabled();
  await u.type(screen.getByLabelText('Type RESET to remove the PIN'), 'RESET');
  await u.click(remove);
  expect(await screen.findByText('SECRET')).toBeInTheDocument();
  expect(hasPin()).toBe(false);
});
