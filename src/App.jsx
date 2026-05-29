import { useState, useCallback, useEffect } from 'react';
import HomeScreen from './screens/HomeScreen.jsx';
import SetupScreen from './screens/SetupScreen.jsx';
import ScoringScreen from './screens/ScoringScreen.jsx';
import SummaryScreen from './screens/SummaryScreen.jsx';
import RosterScreen from './screens/RosterScreen.jsx';
import BottomNav from './components/BottomNav.jsx';

const VIEWS = {
  HOME: 'home',
  SETUP: 'setup',
  SCORING: 'scoring',
  SUMMARY: 'summary',
  ROSTER: 'roster',
};

// Hash-route encoding so refreshes land back on the same screen.
//   #/                       -> home
//   #/setup                  -> setup
//   #/roster                 -> roster
//   #/match/<id>             -> scoring
//   #/match/<id>/summary     -> summary
const viewToHash = (view, matchId) => {
  if (view === VIEWS.SETUP) return '#/setup';
  if (view === VIEWS.ROSTER) return '#/roster';
  if (view === VIEWS.SCORING && matchId) return `#/match/${matchId}`;
  if (view === VIEWS.SUMMARY && matchId) return `#/match/${matchId}/summary`;
  return '#/';
};

const parseHash = (hash) => {
  const path = (hash || '').replace(/^#/, '') || '/';
  if (path === '/' || path === '') return { view: VIEWS.HOME, matchId: null };
  if (path === '/setup') return { view: VIEWS.SETUP, matchId: null };
  if (path === '/roster') return { view: VIEWS.ROSTER, matchId: null };
  const m = path.match(/^\/match\/([^/]+)(\/summary)?\/?$/);
  if (m) {
    return { view: m[2] ? VIEWS.SUMMARY : VIEWS.SCORING, matchId: m[1] };
  }
  return { view: VIEWS.HOME, matchId: null };
};

export default function App() {
  const [{ view, matchId }, setRoute] = useState(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    // Make sure the initial URL reflects current state (e.g. user landed on `#`).
    if (!window.location.hash) {
      window.history.replaceState(null, '', viewToHash(VIEWS.HOME, null));
    }
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextView, nextMatchId = null) => {
    const nextHash = viewToHash(nextView, nextMatchId);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      // Same hash — still ensure state matches (defensive).
      setRoute({ view: nextView, matchId: nextMatchId });
    }
  }, []);

  const showNav = view === VIEWS.HOME || view === VIEWS.ROSTER;

  let screen;
  if (view === VIEWS.SETUP) screen = <SetupScreen onNavigate={navigate} />;
  else if (view === VIEWS.ROSTER) screen = <RosterScreen onNavigate={navigate} />;
  else if (view === VIEWS.SCORING) screen = <ScoringScreen matchId={matchId} onNavigate={navigate} />;
  else if (view === VIEWS.SUMMARY) screen = <SummaryScreen matchId={matchId} onNavigate={navigate} />;
  else screen = <HomeScreen onNavigate={navigate} />;

  return (
    <>
      {screen}
      {showNav && <BottomNav currentView={view} onNavigate={navigate} />}
    </>
  );
}

export { VIEWS };
