import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

/**
 * The round + button. Rendered straight into <body>: inside a page, the page's
 * slide-in animation would pin it to the page instead of the screen, and it
 * would land on top of the list.
 */
export default function Fab({ to, label }: { to: string; label: string }) {
  return createPortal(
    <Link to={to} className="btn fab" aria-label={label}>
      <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>
    </Link>,
    document.body,
  );
}
