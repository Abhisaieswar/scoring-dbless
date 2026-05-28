export default function PlayersCard({ teamName, players, onChange }) {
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
        {players.map((p, i) => (
          <div key={i} className="player-row">
            <input
              type="text"
              placeholder={`Player ${i + 1}`}
              value={p}
              onChange={(e) => updateAt(i, e.target.value)}
            />
            {players.length > 2 && (
              <button className="remove-btn" onClick={() => removeAt(i)}>×</button>
            )}
          </div>
        ))}
      </div>
      <button className="btn-secondary" onClick={add}>+ Add Player</button>
    </div>
  );
}
