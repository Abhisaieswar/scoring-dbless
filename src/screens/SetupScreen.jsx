import { useState } from 'react';
import { useMatchStore, useRoster } from '../store/MatchStore.jsx';
import { useToast } from '../components/Toast.jsx';
import Header from '../components/Header.jsx';
import { VIEWS } from '../App.jsx';
import ExtrasConfigCard from '../components/ExtrasConfigCard.jsx';
import PlayersCard from '../components/PlayersCard.jsx';

const DEFAULT_SETUP = {
  teamA: 'Team A',
  teamB: 'Team B',
  playersA: [],
  playersB: [],
  overs: 5,
  battingFirst: 'A',
  extrasConfig: { wide: true, noBall: true, bye: true, legBye: true },
};

export default function SetupScreen({ onNavigate }) {
  const [setup, setSetup] = useState(DEFAULT_SETUP);
  const { actions } = useMatchStore();
  const roster = useRoster();
  const toast = useToast();

  const update = (patch) => setSetup((s) => ({ ...s, ...patch }));

  const startMatch = () => {
    const a = setup.teamA.trim();
    const b = setup.teamB.trim();
    const pa = setup.playersA.map((p) => p.trim()).filter(Boolean);
    const pb = setup.playersB.map((p) => p.trim()).filter(Boolean);

    if (!a || !b) return toast('Enter both team names');
    if (pa.length < 2) return toast(`Add at least 2 players for ${a}`);
    if (pb.length < 2) return toast(`Add at least 2 players for ${b}`);
    if (!setup.overs || setup.overs < 1) return toast('Set overs');

    actions.ensurePlayers([...pa, ...pb]);

    const m = actions.createMatch({
      teamA: a,
      teamB: b,
      playersA: pa,
      playersB: pb,
      overs: setup.overs,
      battingFirst: setup.battingFirst,
      extrasConfig: { ...setup.extrasConfig },
    });
    onNavigate(VIEWS.SCORING, m.id);
  };

  return (
    <div id="app">
      <Header title="New Match" onBack={() => onNavigate(VIEWS.HOME)} />

      <div className="card">
        <div className="field">
          <label>Team A Name</label>
          <input
            type="text"
            value={setup.teamA}
            onChange={(e) => update({ teamA: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Team B Name</label>
          <input
            type="text"
            value={setup.teamB}
            onChange={(e) => update({ teamB: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Overs per innings</label>
          <input
            type="number"
            min="1"
            max="50"
            value={setup.overs}
            onChange={(e) => update({ overs: parseInt(e.target.value) || 1 })}
          />
        </div>
        <div className="field">
          <label>Batting first</label>
          <div className="option-list">
            {[['A', setup.teamA], ['B', setup.teamB]].map(([key, label]) => (
              <div
                key={key}
                className={`option-row${setup.battingFirst === key ? ' selected' : ''}`}
                onClick={() => update({ battingFirst: key })}
              >
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ExtrasConfigCard
        config={setup.extrasConfig}
        onToggle={(key) =>
          update({
            extrasConfig: { ...setup.extrasConfig, [key]: !setup.extrasConfig[key] },
          })
        }
      />

      <PlayersCard
        teamName={setup.teamA}
        players={setup.playersA}
        onChange={(playersA) => update({ playersA })}
        onAddToRoster={(name) => actions.addPlayer(name)}
        roster={roster}
        otherTeamNames={setup.playersB}
      />
      <PlayersCard
        teamName={setup.teamB}
        players={setup.playersB}
        onChange={(playersB) => update({ playersB })}
        onAddToRoster={(name) => actions.addPlayer(name)}
        roster={roster}
        otherTeamNames={setup.playersA}
      />

      <button className="btn-primary" onClick={startMatch}>Start Match</button>
    </div>
  );
}
