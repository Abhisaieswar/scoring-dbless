import { VIEWS } from '../App.jsx';

export default function BottomNav({ currentView, onNavigate }) {
  return (
    <nav className="bottom-nav">
      <button
        className={`bottom-nav-item${currentView === VIEWS.HOME ? ' active' : ''}`}
        onClick={() => onNavigate(VIEWS.HOME)}
      >
        <span className="bottom-nav-icon">🏏</span>
        <span className="bottom-nav-label">Matches</span>
      </button>

      <button
        className="bottom-nav-fab"
        onClick={() => onNavigate(VIEWS.SETUP)}
        aria-label="New match"
      >
        <span>+</span>
      </button>

      <button
        className={`bottom-nav-item${currentView === VIEWS.ROSTER ? ' active' : ''}`}
        onClick={() => onNavigate(VIEWS.ROSTER)}
      >
        <span className="bottom-nav-icon">👥</span>
        <span className="bottom-nav-label">Players</span>
      </button>
    </nav>
  );
}
