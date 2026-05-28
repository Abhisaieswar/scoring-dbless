import { useState } from 'react';
import { useMatch, useMatchStore } from '../store/MatchStore.jsx';
import { currentInnings, bowlingPlayers, battingPlayers } from '../utils/cricket.js';
import { VIEWS } from '../App.jsx';
import Header from '../components/Header.jsx';
import Scoreboard from '../scoring/Scoreboard.jsx';
import BatsmanCard from '../scoring/BatsmanCard.jsx';
import BowlerCard from '../scoring/BowlerCard.jsx';
import ThisOver from '../scoring/ThisOver.jsx';
import RunPad from '../scoring/RunPad.jsx';
import PickPlayerCard from '../scoring/PickPlayerCard.jsx';
import InitialSetupCard from '../scoring/InitialSetupCard.jsx';
import WicketModal from '../modals/WicketModal.jsx';
import ExtrasModal from '../modals/ExtrasModal.jsx';
import ChangeBowlerModal from '../modals/ChangeBowlerModal.jsx';
import EditScoreModal from '../modals/EditScoreModal.jsx';
import ChangeBatterModal from '../modals/ChangeBatterModal.jsx';
import RetireBatsmanModal from '../modals/RetireBatsmanModal.jsx';
import { exportMatchReport } from '../utils/pdfExport.js';

export default function ScoringScreen({ matchId, onNavigate }) {
  const match = useMatch(matchId);
  const { actions } = useMatchStore();
  const [modal, setModal] = useState(null); // 'wicket' | 'extras' | 'changeBowler' | 'edit'

  if (!match) {
    onNavigate(VIEWS.HOME);
    return null;
  }
  const inn = currentInnings(match);
  const undoCount = actions.undoSize(matchId);

  const needsStriker = !inn.strikerName;
  const needsNonStriker = inn.strikerName && !inn.nonStrikerName;
  const needsBowler = inn.strikerName && inn.nonStrikerName && !inn.currentBowlerName;
  // All three missing → show the combined revisable setup card.
  const needsInitialSetup =
    !inn.strikerName && !inn.nonStrikerName && !inn.currentBowlerName;

  return (
    <div id="app">
      <Header
        title={`${match.teamA} vs ${match.teamB}`}
        onBack={() => onNavigate(VIEWS.HOME)}
        right={
          <button className="btn-ghost" onClick={() => onNavigate(VIEWS.SUMMARY, matchId)}>
            📊
          </button>
        }
      />

      {match.currentInnings === 2 && match.target && (
        <div className="innings-banner">Innings 2 • Target: {match.target}</div>
      )}

      <Scoreboard match={match} inn={inn} />

      {inn.runs === 0 &&
        inn.wickets === 0 &&
        inn.overs === 0 &&
        inn.balls === 0 &&
        inn.currentOverBalls.length === 0 && (
          <button
            className="btn-secondary"
            style={{ width: '100%', marginBottom: 12, fontSize: 13 }}
            onClick={() => actions.swapBattingSide(matchId)}
          >
            ↔ Wrong batting team? Swap sides
          </button>
      )}

      {needsInitialSetup && (
        <InitialSetupCard
          match={match}
          inn={inn}
          onConfirm={(payload) => actions.startInnings(matchId, payload)}
        />
      )}

      {!needsInitialSetup && needsStriker && (
        <PickPlayerCard
          title="Select Striker"
          players={battingPlayers(match, inn).filter(
            (p) => !inn.batsmen[p] || !inn.batsmen[p].out
          )}
          onPick={(name) => actions.setStriker(matchId, name)}
        />
      )}

      {!needsInitialSetup && needsNonStriker && (
        <PickPlayerCard
          title="Select Non-Striker"
          players={battingPlayers(match, inn).filter(
            (p) =>
              p !== inn.strikerName && (!inn.batsmen[p] || !inn.batsmen[p].out)
          )}
          onPick={(name) => actions.setNonStriker(matchId, name)}
        />
      )}

      {!needsInitialSetup && needsBowler && (
        <PickPlayerCard
          title="Select Bowler"
          players={bowlingPlayers(match, inn)}
          disabledOf={(p) => p === inn.previousBowlerName}
          hintOf={(p) => (p === inn.previousBowlerName ? 'bowled previous over' : null)}
          onPick={(name) => actions.setBowler(matchId, name)}
        />
      )}

      {!needsStriker && !needsNonStriker && !needsBowler && (
        <>
          <div className="batsmen-row">
            <BatsmanCard
              name={inn.strikerName}
              stats={inn.batsmen[inn.strikerName]}
              onStrike
            />
            <BatsmanCard
              name={inn.nonStrikerName}
              stats={inn.batsmen[inn.nonStrikerName]}
            />
          </div>

          <BowlerCard
            name={inn.currentBowlerName}
            stats={inn.bowlers[inn.currentBowlerName]}
          />

          <ThisOver inn={inn} />

          <RunPad onRun={(r) => actions.addRun(matchId, r)} />

          <div className="action-row">
            <button className="run-btn wicket" onClick={() => setModal('wicket')}>
              WICKET
            </button>
            <button className="run-btn extras" onClick={() => setModal('extras')}>
              EXTRAS
            </button>
          </div>

          <div className="action-row">
            <button className="action-btn" onClick={() => actions.swapBatsmen(matchId)}>
              ↔ Swap Batsmen
            </button>
            <button className="action-btn" onClick={() => setModal('changeBowler')}>
              🔄 Change Bowler
            </button>
          </div>

          <div className="action-row">
            <button className="action-btn" onClick={() => setModal('changeBatter')}>
              ↻ Change Batter
            </button>
            <button className="action-btn" onClick={() => setModal('retire')}>
              🚪 Retire
            </button>
          </div>

          <div className="action-row">
            <button
              className={`action-btn${undoCount === 0 ? ' disabled' : ''}`}
              onClick={() => actions.undo(matchId)}
            >
              ↶ Undo{undoCount > 0 ? ` (${undoCount})` : ''}
            </button>
            <button className="action-btn" onClick={() => setModal('edit')}>
              ✎ Edit Score
            </button>
          </div>

          <button
            className="btn-ghost"
            style={{ width: '100%', marginTop: 8 }}
            onClick={() => onNavigate(VIEWS.SUMMARY, matchId)}
          >
            View Full Scorecard
          </button>

          <button
            className="btn-secondary"
            style={{ width: '100%', marginTop: 8 }}
            onClick={() => exportMatchReport(match)}
          >
            ⬇ Download Match Report
          </button>
        </>
      )}

      {modal === 'wicket' && (
        <WicketModal
          match={match}
          onClose={() => setModal(null)}
          onConfirm={(payload) => {
            actions.recordWicket(matchId, payload);
            setModal(null);
          }}
        />
      )}
      {modal === 'extras' && (
        <ExtrasModal
          match={match}
          onClose={() => setModal(null)}
          onConfirm={(payload) => {
            actions.recordExtra(matchId, payload);
            setModal(null);
          }}
        />
      )}
      {modal === 'changeBowler' && (
        <ChangeBowlerModal
          match={match}
          onClose={() => setModal(null)}
          onPick={(name) => {
            actions.setBowler(matchId, name);
            setModal(null);
          }}
        />
      )}
      {modal === 'edit' && (
        <EditScoreModal
          match={match}
          onClose={() => setModal(null)}
          onApply={(edits) => {
            actions.applyEdit(matchId, edits);
            setModal(null);
          }}
        />
      )}
      {modal === 'changeBatter' && (
        <ChangeBatterModal
          match={match}
          onClose={() => setModal(null)}
          onConfirm={(payload) => {
            actions.changeBatter(matchId, payload);
            setModal(null);
          }}
        />
      )}
      {modal === 'retire' && (
        <RetireBatsmanModal
          match={match}
          onClose={() => setModal(null)}
          onConfirm={(payload) => {
            actions.retireBatsman(matchId, payload);
            setModal(null);
          }}
        />
      )}
    </div>
  );
}
