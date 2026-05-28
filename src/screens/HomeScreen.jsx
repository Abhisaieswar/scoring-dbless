import { useState } from 'react';
import { useMatchStore } from '../store/MatchStore.jsx';
import { VIEWS } from '../App.jsx';
import MatchListItem from '../components/MatchListItem.jsx';
import ConfirmModal from '../modals/ConfirmModal.jsx';

export default function HomeScreen({ onNavigate }) {
  const { matches, actions } = useMatchStore();
  const [confirm, setConfirm] = useState(null);

  const sorted = [...matches].sort((a, b) => b.createdAt - a.createdAt);

  const openMatch = (m) => {
    onNavigate(m.status === 'done' ? VIEWS.SUMMARY : VIEWS.SCORING, m.id);
  };

  return (
    <div id="app">
      <div className="header">
        <h1>Cricket Scorer</h1>
        {matches.length > 0 && (
          <button
            className="btn-ghost"
            onClick={() =>
              setConfirm({
                title: 'Delete ALL matches?',
                body: 'All stored match data will be erased from this device.',
                confirmText: 'Delete All',
                onConfirm: () => {
                  actions.clearAll();
                  setConfirm(null);
                },
              })
            }
          >
            Clear All
          </button>
        )}
      </div>

      <button className="btn-primary" onClick={() => onNavigate(VIEWS.SETUP)}>
        + New Match
      </button>
      <button
        className="btn-secondary"
        style={{ width: '100%', marginTop: 8 }}
        onClick={() => onNavigate(VIEWS.ROSTER)}
      >
        👥 Manage Players
      </button>

      <div style={{ marginTop: 20 }}>
        {sorted.length === 0 ? (
          <div className="empty-state">
            <div className="icon">🏏</div>
            <div>No matches yet</div>
            <div style={{ fontSize: 12, marginTop: 6 }}>Tap "New Match" to begin</div>
          </div>
        ) : (
          sorted.map((m) => (
            <MatchListItem
              key={m.id}
              match={m}
              onOpen={() => openMatch(m)}
              onDelete={() =>
                setConfirm({
                  title: 'Delete match?',
                  body: `${m.teamA} vs ${m.teamB} will be permanently removed.`,
                  confirmText: 'Delete',
                  onConfirm: () => {
                    actions.deleteMatch(m.id);
                    setConfirm(null);
                  },
                })
              }
            />
          ))
        )}
      </div>

      {confirm && (
        <ConfirmModal
          {...confirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
