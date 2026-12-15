import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import TabBar from './components/TabBar';

function Stub({ title }: { title: string }) {
  return (
    <section className="screen">
      <h1>{title}</h1>
    </section>
  );
}

function Shell() {
  return (
    <div className="app">
      <header className="top">
        <span className="brand">Her movie journal</span>
        <Link to="/settings" className="icon-btn" aria-label="Settings">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </Link>
      </header>
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/movies" replace />} />
          <Route path="/movies" element={<Stub title="Movies" />} />
          <Route path="/movies/new" element={<Stub title="Add a movie" />} />
          <Route path="/movies/:id" element={<Stub title="Movie" />} />
          <Route path="/movies/:id/edit" element={<Stub title="Edit movie" />} />
          <Route path="/diary" element={<Stub title="Diary" />} />
          <Route path="/diary/new" element={<Stub title="New entry" />} />
          <Route path="/diary/:id" element={<Stub title="Entry" />} />
          <Route path="/vision" element={<VisionSoon />} />
          <Route path="/settings" element={<Stub title="Settings" />} />
        </Routes>
      </main>
      <TabBar />
    </div>
  );
}

function VisionSoon() {
  return (
    <section className="screen empty">
      <h1>Vision board</h1>
      <p>Your collage of pictures, quotes and dreams is coming soon.</p>
    </section>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
