import { EXTRA_SHORT } from '../utils/ballHelpers.js';

function BallChip({ b }) {
  if (b.type === 'wicket') {
    return (
      <div className="ball wicket">
        {b.runs > 0 ? `W+${b.runs}` : 'W'}
      </div>
    );
  }
  if (b.type === 'extra') {
    const isWideOrNB = b.extraType === 'wide' || b.extraType === 'noBall';
    const showRuns = isWideOrNB ? b.runs > 1 : b.runs > 0;
    return (
      <div className="ball extra">
        <span className="extra-label">{EXTRA_SHORT[b.extraType]}</span>
        {showRuns && <span className="extra-runs">{b.runs}</span>}
      </div>
    );
  }
  const cls =
    b.runs === 4 ? 'ball four' :
    b.runs === 6 ? 'ball six' :
    b.runs === 0 ? 'ball dot' : 'ball';
  return <div className={cls}>{b.runs === 0 ? '•' : b.runs}</div>;
}

export default function ThisOver({ inn }) {
  const balls = inn.currentOverBalls;
  return (
    <div className="this-over">
      <div className="label-small">This Over ({inn.balls}/6 legal)</div>
      <div className="balls">
        {balls.length === 0 ? (
          <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>No balls yet</span>
        ) : (
          balls.map((b, i) => <BallChip key={i} b={b} />)
        )}
      </div>
    </div>
  );
}
