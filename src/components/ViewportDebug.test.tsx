import { render, screen } from '@testing-library/react';
import ViewportDebug from './ViewportDebug';

test('shows screen measurements only when the address asks for debug', () => {
  window.history.replaceState(null, '', '/?debug=1');
  const { unmount } = render(<ViewportDebug />);
  expect(screen.getByTestId('viewport-debug')).toHaveTextContent(/inner \d+/);
  unmount();
  window.history.replaceState(null, '', '/');
  render(<ViewportDebug />);
  expect(screen.queryByTestId('viewport-debug')).not.toBeInTheDocument();
});
