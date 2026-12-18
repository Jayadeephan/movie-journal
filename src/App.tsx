import { HashRouter, Link, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import ScreenBoundary from './components/ScreenBoundary';
import { useEffect, useState } from 'react';
import TabBar from './components/TabBar';
import ScrollToTop from './components/ScrollToTop';
import { navDirection, type NavDirection } from './lib/nav';
import StorageBanner from './components/StorageBanner';
import { openDb, requestPersist } from './db/db';
import { fillRuntimes } from './lib/runtimes';
import AddMovieScreen from './movies/AddMovieScreen';
import AddWishScreen from './movies/AddWishScreen';
import PosterWall from './movies/PosterWall';
import TicketScreen from './movies/TicketScreen';
import { ToastProvider } from './components/toast';
import DiaryList from './diary/DiaryList';
import EntryEditor from './diary/EntryEditor';
import SettingsScreen from './settings/SettingsScreen';
import PinGate from './components/PinGate';
import EditMovieScreen from './movies/EditMovieScreen';
import Home from './home/Home';
import SeriesWall from './series/SeriesWall';
import AddSeriesScreen from './series/AddSeriesScreen';
import SeriesTicket from './series/SeriesTicket';
import EditSeriesScreen from './series/EditSeriesScreen';
import FindPosters from './posters/FindPosters';
import WrappedScreen from './wrapped/WrappedScreen';
import VisionScreen from './vision/VisionScreen';
import { SyncPill, SyncProvider } from './sync/SyncProvider';

const SCREEN_MSG = "Something went wrong on this screen. Your journal is safe: open another tab and come back.";
const STORAGE_MSG = "This browser isn't letting the journal save. If you're in private browsing, open it in a normal tab.";

function Shell() {
  const [storageOk, setStorageOk] = useState(true);
  const { pathname, state } = useLocation();
  const zoomed = (state as { zoom?: boolean } | null)?.zoom === true;
  const navType = useNavigationType();
  // Which way the new page slides in, worked out once per page change. Browser back/forward
  // (including the iPhone edge swipe, which already animates) gets no slide of our own.
  const [nav, setNav] = useState<{ path: string; dir: NavDirection | 'none' }>({ path: pathname, dir: 'fade' });
  if (nav.path !== pathname) setNav({ path: pathname, dir: navType === 'POP' || zoomed ? 'none' : navDirection(nav.path, pathname) });
  useEffect(() => {
    let live = true;
    openDb().then((r) => {
      if (!live) return;
      setStorageOk(r.ok);
      if (r.ok) {
        void requestPersist();
        void fillRuntimes();
      }
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="app">
      <ScrollToTop />
      <header className="top">
        <span className="brand">Her movie journal</span>
        <SyncPill />
        <Link to="/settings" className="icon-btn" aria-label="Settings">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </Link>
      </header>
      {!storageOk && <StorageBanner reason={STORAGE_MSG} />}
      <main className="content" data-nav={nav.dir}>
        <ScreenBoundary key={pathname} message={storageOk ? SCREEN_MSG : STORAGE_MSG}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/movies" element={<PosterWall />} />
          <Route path="/movies/new" element={<AddMovieScreen />} />
          <Route path="/movies/wish" element={<AddWishScreen />} />
          <Route path="/movies/:id" element={<TicketScreen />} />
          <Route path="/movies/:id/edit" element={<EditMovieScreen />} />
          <Route path="/series" element={<SeriesWall />} />
          <Route path="/series/new" element={<AddSeriesScreen />} />
          <Route path="/series/:id" element={<SeriesTicket />} />
          <Route path="/series/:id/edit" element={<EditSeriesScreen />} />
          <Route path="/diary" element={<DiaryList />} />
          <Route path="/diary/new" element={<EntryEditor key="new" />} />
          <Route path="/diary/:id" element={<EntryEditor />} />
          <Route path="/vision" element={<VisionScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/posters" element={<FindPosters />} />
          <Route path="/wrapped/:year" element={<WrappedScreen />} />
        </Routes>
        </ScreenBoundary>
      </main>
      <TabBar />
    </div>
  );
}

export default function App() {
  return (
    <PinGate>
      <ToastProvider>
        <SyncProvider>
          <HashRouter>
            <Shell />
          </HashRouter>
        </SyncProvider>
      </ToastProvider>
    </PinGate>
  );
}
