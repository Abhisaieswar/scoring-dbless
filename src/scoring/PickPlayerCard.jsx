export default function PickPlayerCard({
  title,
  players,
  onPick,
  disabledOf = () => false,
  hintOf = () => null,
}) {
  return (
    <div className="card">
      <h3 style={{ marginBottom: 12 }}>{title}</h3>
      <div className="option-list">
        {players.map((p) => {
          const disabled = disabledOf(p);
          const hint = hintOf(p);
          return (
            <div
              key={p}
              className="option-row"
              style={disabled ? { opacity: 0.4 } : undefined}
              onClick={() => !disabled && onPick(p)}
            >
              <span>{p}</span>
              {hint && (
                <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-dim)' }}>
                  {hint}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
