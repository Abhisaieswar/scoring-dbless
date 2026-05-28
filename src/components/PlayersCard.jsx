import PlayerNameInput from './PlayerNameInput.jsx';

export default function PlayersCard({
  teamName,
  players,
  onChange,
  roster = [],
  otherTeamNames = [],
}) {
  const updateAt = (i, value) => {
    const next = [...players];
    next[i] = value;
    onChange(next);
  };

  const removeAt = (i) => {
    const next = players.filter((_, idx) => idx !== i);
    onChange(next);
  };

  const add = () => onChange([...players, '']);

  return (
    <div className="card team-section">
      <h3>{teamName} Players</h3>
      <div className="player-list">
        {players.map((p, i) => {
          // Exclude: every other slot in this team + everything in the other team.
          // The input itself filters out its own current value so re-picking still works.
          const sameTeamOthers = players.filter((_, idx) => idx !== i);
          const exclude = [...sameTeamOthers, ...otherTeamNames];
          return (
            <div key={i} className="player-row">
              <PlayerNameInput
                value={p}
                onChange={(v) => updateAt(i, v)}
                placeholder={`Player ${i + 1}`}
                roster={roster}
                excludeNames={exclude}
              />
              {players.length > 2 && (
                <button className="remove-btn" onClick={() => removeAt(i)}>×</button>
              )}
            </div>
          );
        })}
      </div>
      <button className="btn-secondary" onClick={add}>+ Add Player</button>
    </div>
  );
}
