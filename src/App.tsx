import { Command, Moon, Sun } from '@phosphor-icons/react';
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { toggleTheme, useTheme } from './lib/theme';
import { Landing } from './pages/Landing';
import { Logo } from './ui/Logo';
import { Palette } from './ui/Palette';
import { ToastHost } from './ui/bits';

const NewTrip = lazy(() => import('./pages/NewTrip').then((m) => ({ default: m.NewTrip })));
const Trips = lazy(() => import('./pages/Trips').then((m) => ({ default: m.Trips })));
const TripPage = lazy(() => import('./pages/TripPage').then((m) => ({ default: m.TripPage })));
const Explore = lazy(() => import('./pages/Explore').then((m) => ({ default: m.Explore })));
const Shared = lazy(() => import('./pages/Shared').then((m) => ({ default: m.Shared })));

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed
      ? <main className="page narrow"><h1>This page stopped working</h1><p>Your trips are saved in this browser.</p><p><a className="button" href="/trips">Open your trips</a></p></main>
      : this.props.children;
  }
}

export const App = () => {
  const theme = useTheme();
  const { pathname } = useLocation();
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!pathname.startsWith('/trip/')) window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <Link to="/" aria-label="SAFAR home"><Logo /></Link>
        <nav aria-label="Main">
          <NavLink to="/trips">Trips</NavLink>
          <NavLink to="/explore">Explore</NavLink>
        </nav>
        <button type="button" className="icon wide-only" onClick={() => setPalette(true)} aria-label="Open command menu" title="Command menu (Ctrl or Cmd + K)"><Command /></button>
        <button type="button" className="icon" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>{theme === 'dark' ? <Sun /> : <Moon />}</button>
        {pathname !== '/new' && <Link className="button small" to="/new">Plan a trip</Link>}
      </header>
      <Boundary key={pathname.split('/').slice(0, 3).join('/')}>
        <Suspense fallback={<main id="main" className="page" aria-busy="true"><p className="hint">Loading</p></main>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/new" element={<NewTrip />} />
            <Route path="/trips" element={<Trips />} />
            <Route path="/trip/:id" element={<TripPage />} />
            <Route path="/trip/:id/:tab" element={<TripPage />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/shared" element={<Shared />} />
            <Route path="*" element={<main id="main" className="page narrow"><h1>There is no page here</h1><p>The link may be old or mistyped.</p><p><Link className="button" to="/trips">Open your trips</Link></p></main>} />
          </Routes>
        </Suspense>
      </Boundary>
      {palette && <Palette onClose={() => setPalette(false)} />}
      <ToastHost />
    </>
  );
};
