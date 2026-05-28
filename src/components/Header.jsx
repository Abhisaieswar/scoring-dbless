export default function Header({ title, onBack, right = null }) {
  return (
    <div className="header">
      {onBack ? (
        <button className="back-btn" onClick={onBack} aria-label="Back">←</button>
      ) : (
        <div style={{ width: 30 }} />
      )}
      <h1>{title}</h1>
      <div>{right ?? <div style={{ width: 30 }} />}</div>
    </div>
  );
}
