const TYPES = [
  { key: 'wide', label: 'Wides', hint: '+1 penalty, ball not counted' },
  { key: 'noBall', label: 'No-balls', hint: '+1 penalty, ball not counted' },
  { key: 'bye', label: 'Byes', hint: 'Runs added to extras, ball counted' },
  { key: 'legBye', label: 'Leg-byes', hint: 'Runs added to extras, ball counted' },
];

export default function ExtrasConfigCard({ config, onToggle }) {
  return (
    <div className="card team-section">
      <h3>Extras Rules</h3>
      <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 10 }}>
        Toggle which extras count in this match.
      </div>
      <div className="option-list">
        {TYPES.map((t) => (
          <div
            key={t.key}
            className="option-row toggle-row"
            onClick={() => onToggle(t.key)}
          >
            <div style={{ flex: 1 }}>
              <div>{t.label}</div>
              <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>
                {t.hint}
              </div>
            </div>
            <span className={`toggle-pill ${config[t.key] ? 'on' : 'off'}`}>
              {config[t.key] ? 'ON' : 'OFF'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
