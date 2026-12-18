import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import ScrollToTop from './ScrollToTop';

test('a new page starts at the top', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const u = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/movies']}>
      <ScrollToTop />
      <Routes>
        <Route path="/movies" element={<Link to="/movies/m1">Open</Link>} />
        <Route path="/movies/m1" element={<p>Detail</p>} />
      </Routes>
    </MemoryRouter>,
  );
  scroll.mockClear();
  await u.click(screen.getByRole('link', { name: 'Open' }));
  expect(await screen.findByText('Detail')).toBeInTheDocument();
  expect(scroll).toHaveBeenCalledWith(0, 0);
  scroll.mockRestore();
});
