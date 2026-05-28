import { useState } from 'react';
import OptionList from '../components/OptionList.jsx';
import { battingPlayers, bowlingPlayers } from '../utils/cricket.js';

// Single-page setup for the start of an innings. All three picks (striker,
// non-striker, bowler) are revisable until the user taps "Start Innings".
export default function InitialSetupCard({ match, inn, onConfirm }) {
  const [striker, setStriker] = useState(null);
  const [nonStriker, setNonStriker] = useState(null);
  const [bowler, setBowler] = useState(null);

  const battersAll = battingPlayers(match, inn).filter(
    (p) => !inn.batsmen[p] || !inn.batsmen[p].out,
  );
  const bowlersAll = bowlingPlayers(match, inn);

  const strikerOptions = battersAll
    .filter((p) => p !== nonStriker)
    .map((p) => ({ key: p, label: p }));

  const nonStrikerOptions = battersAll
    .filter((p) => p !== striker)
    .map((p) => ({ key: p, label: p }));

  const bowlerOptions = bowlersAll.map((p) => ({
    key: p,
    label: p,
    disabled: p === inn.previousBowlerName,
    hint: p === inn.previousBowlerName ? 'bowled previous over' : null,
  }));

  const canStart = striker && nonStriker && bowler && striker !== nonStriker;

  return (
    <div className="card">
      <h3 style={{ marginBottom: 12 }}>Start Innings</h3>
      <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 12 }}>
        Pick all three — tap any selection again to change it before starting.
      </div>

      <div className="field">
        <label>Striker</label>
        <OptionList options={strikerOptions} value={striker} onChange={setStriker} />
      </div>

      <div className="field">
        <label>Non-Striker</label>
        <OptionList options={nonStrikerOptions} value={nonStriker} onChange={setNonStriker} />
      </div>

      <div className="field">
        <label>Bowler</label>
        <OptionList options={bowlerOptions} value={bowler} onChange={setBowler} />
      </div>

      <button
        className={`btn-primary${!canStart ? ' disabled' : ''}`}
        disabled={!canStart}
        onClick={() => canStart && onConfirm({ striker, nonStriker, bowler })}
      >
        Start Innings
      </button>
    </div>
  );
}
