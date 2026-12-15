import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { hasPin } from '../lib/pin';
import SettingsScreen from './SettingsScreen';

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
});

const ui = () => render(<MemoryRouter><SettingsScreen /></MemoryRouter>);

test('restoring a bad file shows why, in plain words', async () => {
  const u = userEvent.setup();
  ui();
  await u.upload(screen.getByLabelText('Restore from a file'), new File(['nope'], 'x.json', { type: 'application/json' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("This isn't a journal backup file");
});

test('setting a PIN needs the same digits twice', async () => {
  const u = userEvent.setup();
  ui();
  await u.click(screen.getByRole('button', { name: 'Set a PIN' }));
  await u.type(screen.getByLabelText('New PIN'), '2580');
  await u.type(screen.getByLabelText('Type it again'), '2581');
  await u.click(screen.getByRole('button', { name: 'Save PIN' }));
  expect(await screen.findByText("Those PINs don't match")).toBeInTheDocument();
  expect(hasPin()).toBe(false);
  await u.clear(screen.getByLabelText('Type it again'));
  await u.type(screen.getByLabelText('Type it again'), '2580');
  await u.click(screen.getByRole('button', { name: 'Save PIN' }));
  expect(await screen.findByRole('button', { name: 'Turn off PIN' })).toBeInTheDocument();
  expect(hasPin()).toBe(true);
});

test('About credits TMDB and explains privacy honestly', () => {
  ui();
  expect(screen.getByText('This product uses the TMDB API but is not endorsed or certified by TMDB.')).toBeInTheDocument();
  expect(screen.getByText(/It isn't encrypted/)).toBeInTheDocument();
});
