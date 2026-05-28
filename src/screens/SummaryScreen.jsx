import { useState } from 'react';
import { useMatch, useMatchStore } from '../store/MatchStore.jsx';
import { matchResult } from '../utils/cricket.js';
import Header from '../components/Header.jsx';
import Tabs from '../components/Tabs.jsx';
import { VIEWS } from '../App.jsx';
import CommentaryTab from '../summary/CommentaryTab.jsx';
import OversTab from '../summary/OversTab.jsx';
import ScorecardTab from '../summary/ScorecardTab.jsx';
import ConfirmModal from '../modals/ConfirmModal.jsx';

const CONTENT_TABS = [
  { key: 'commentary', label: 'Commentary' },
  { key: 'overs', label: 'Overs' },
  { key: 'scorecard', label: 'Scorecard' },
];

export default function SummaryScreen({ matchId, onNavigate }) {
  const match = useMatch(matchId);
  const { actions } = useMatchStore();
  const [contentTab, setContentTab] = useState('commentary');
  const [inningsIndex, setInningsIndex] = useState(match ? match.currentInnings - 1 : 0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!match) {
    onNavigate(VIEWS.HOME);
    return null;
  }
  const inn = match.innings[inningsIndex] || match.innings[match.currentInnings - 1];

  return (
    <div id="app">
      <Header
        title={match.status === 'done' ? 'Match Detail' : 'Live Match'}
        onBack={() => onNavigate(match.status === 'done' ? VIEWS.HOME : VIEWS.SCORING, matchId)}
      />

      {match.status === 'done' ? (
        <div className="innings-banner">{matchResult(match)}</div>
      ) : (
        match.currentInnings === 2 && match.target && (
          <div className="innings-banner">Target: {match.target}</div>
        )
      )}

      <div className="mini-scoreboard">
        <div className="teams-row">{inn.battingTeam}</div>
        <div className="score-mid">{inn.runs}/{inn.wickets}</div>
        <div className="overs-small">({inn.overs}.{inn.balls} ov)</div>
      </div>

      {match.innings.length > 1 && (
        <Tabs
          className="innings-tabs"
          tabs={match.innings.map((it, idx) => ({
            key: idx,
            label: `${it.battingTeam} ${it.runs}/${it.wickets}`,
          }))}
          active={inningsIndex}
          onChange={setInningsIndex}
        />
      )}

      <Tabs tabs={CONTENT_TABS} active={contentTab} onChange={setContentTab} />

      {contentTab === 'commentary' && <CommentaryTab match={match} inn={inn} />}
      {contentTab === 'overs' && <OversTab inn={inn} />}
      {contentTab === 'scorecard' && <ScorecardTab match={match} inn={inn} />}

      <button
        className="btn-danger"
        style={{ width: '100%', marginTop: 14 }}
        onClick={() => setConfirmDelete(true)}
      >
        Delete This Match
      </button>

      {confirmDelete && (
        <ConfirmModal
          title="Delete match?"
          body={`${match.teamA} vs ${match.teamB} will be permanently removed.`}
          confirmText="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            actions.deleteMatch(matchId);
            setConfirmDelete(false);
            onNavigate(VIEWS.HOME);
          }}
        />
      )}
    </div>
  );
}
