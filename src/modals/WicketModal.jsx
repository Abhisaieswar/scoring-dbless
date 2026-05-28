import { useMemo, useState } from 'react';
import Modal, { ModalActions } from '../components/Modal.jsx';
import OptionList from '../components/OptionList.jsx';
import { currentInnings, battingPlayers, bowlingPlayers } from '../utils/cricket.js';

const DISMISSAL_OPTIONS = [
  { key: 'bowled', label: 'Bowled' },
  { key: 'caught', label: 'Caught' },
  { key: 'lbw', label: 'LBW' },
  { key: 'run_out', label: 'Run Out' },
  { key: 'stumped', label: 'Stumped' },
];

export default function WicketModal({ match, onClose, onConfirm }) {
  const inn = currentInnings(match);

  // Derived constants for this modal's lifetime — based on state at open time.
  const ctx = useMemo(() => {
    // A player is available as the new batsman if: not currently batting, AND
    // (never batted OR retired — retired batsmen can return).
    const currentlyBatting = new Set([inn.strikerName, inn.nonStrikerName]);
    const availableNew = battingPlayers(match, inn).filter((p) => {
      if (currentlyBatting.has(p)) return false;
      const rec = inn.batsmen[p];
      if (!rec) return true;
      if (!rec.out) return false;
      return Boolean(rec.retired);
    });
    const battingTeamSize = battingPlayers(match, inn).length;
    const willBeAllOut = inn.wickets + 1 >= battingTeamSize - 1;
    const willEndOver = inn.balls === 5;
    const willEndOversIfOverEnds = inn.overs + 1 >= match.overs;
    const willEndInnings = willBeAllOut || (willEndOver && willEndOversIfOverEnds);
    const availableBowlers = bowlingPlayers(match, inn).filter(
      (p) => p !== inn.currentBowlerName,
    );
    return { availableNew, willEndInnings, willEndOver, availableBowlers };
  }, [match, inn]);

  const [dismissalType, setDismissalType] = useState('bowled');
  const [batsmanOut, setBatsmanOut] = useState(inn.strikerName);
  const [newBatsman, setNewBatsman] = useState(ctx.availableNew[0] || '');
  const [runsBeforeWicket, setRunsBeforeWicket] = useState(0);
  const showBowlerPicker = ctx.willEndOver && !ctx.willEndInnings;
  const [newBowler, setNewBowler] = useState(showBowlerPicker ? ctx.availableBowlers[0] || '' : '');

  const batsmanOutOptions = [
    { key: inn.strikerName, label: `${inn.strikerName} (striker)` },
    ...(dismissalType === 'run_out'
      ? [{ key: inn.nonStrikerName, label: `${inn.nonStrikerName} (non-striker)` }]
      : []),
  ];

  const handleConfirm = () => {
    onConfirm({
      dismissalType,
      batsmanOut,
      newBatsman: ctx.willEndInnings ? null : newBatsman,
      runsBeforeWicket: dismissalType === 'run_out' ? runsBeforeWicket : 0,
      newBowler: showBowlerPicker ? newBowler : null,
    });
  };

  return (
    <Modal onClose={onClose}>
      <h2>Wicket</h2>

      <div className="field">
        <label>How out</label>
        <OptionList
          options={DISMISSAL_OPTIONS}
          value={dismissalType}
          onChange={setDismissalType}
        />
      </div>

      <div className="field">
        <label>Batsman out</label>
        <OptionList
          options={batsmanOutOptions}
          value={batsmanOut}
          onChange={setBatsmanOut}
        />
      </div>

      {dismissalType === 'run_out' && (
        <div className="field">
          <label>Runs completed before run out</label>
          <div className="pill-row">
            {[0, 1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                className={`pill-btn${runsBeforeWicket === n ? ' selected' : ''}`}
                onClick={() => setRunsBeforeWicket(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {ctx.willEndInnings ? (
        <div style={{ color: 'var(--text-dim)', fontSize: 13, marginBottom: 12 }}>
          Innings will end after this wicket.
        </div>
      ) : ctx.availableNew.length > 0 ? (
        <div className="field">
          <label>New batsman</label>
          <OptionList
            options={ctx.availableNew.map((p) => ({
              key: p,
              label: p,
              hint: inn.batsmen[p]?.retired ? 'retired — will return' : null,
            }))}
            value={newBatsman}
            onChange={setNewBatsman}
          />
        </div>
      ) : (
        <div style={{ color: 'var(--text-dim)', fontSize: 13, marginBottom: 12 }}>
          No more batsmen — innings will end.
        </div>
      )}

      {showBowlerPicker && (
        <div className="field">
          <label>Next over — Bowler</label>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 6 }}>
            This wicket ends the over. Pick the next bowler.
          </div>
          <OptionList
            options={ctx.availableBowlers.map((p) => ({ key: p, label: p }))}
            value={newBowler}
            onChange={setNewBowler}
          />
        </div>
      )}

      <ModalActions>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={handleConfirm}>Confirm</button>
      </ModalActions>
    </Modal>
  );
}
