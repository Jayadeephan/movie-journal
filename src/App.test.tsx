import { render, screen } from '@testing-library/react';
import App from './App';

test('shows three tabs and opens Movies by default', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Movies' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Diary' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Vision' })).toBeInTheDocument();
});

test('settings is reachable', () => {
  window.location.hash = '#/settings';
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
});
