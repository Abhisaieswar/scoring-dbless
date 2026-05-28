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

function OverCard({ over }) {
  return (
    <div className="over-card">
      <div className="over-card-head">
        <div className="over-card-title">
          <span className="over-card-num">
            Over {over.overNumber}{over.inProgress ? ' (live)' : ''}
          </span>
          <span className="over-card-bowler">{over.bowler || '—'}</span>
        </div>
        <div className="over-card-runs">
          {over.runs} run{over.runs !== 1 ? 's' : ''}
        </div>
      </div>
      <div className="balls">
        {over.balls.map((b, i) => <BallChip key={i} b={b} />)}
      </div>
    </div>
  );
}

export default function OversTab({ inn }) {
  const overs = [...inn.overHistory];
  if (inn.currentOverBalls.length > 0) {
    overs.push({
      overNumber: inn.overs + 1,
      bowler: inn.currentBowlerName,
      runs: inn.currentOverBalls.reduce((s, b) => s + (b.runs || 0), 0),
      wickets: inn.currentOverBalls.filter((b) => b.type === 'wicket').length,
      balls: inn.currentOverBalls,
      inProgress: true,
    });
  }

  if (overs.length === 0) {
    return (
      <div className="overs-list">
        <div className="empty-state" style={{ padding: '30px 10px' }}>
          <div className="icon">🎯</div>
          <div>No overs bowled yet</div>
        </div>
      </div>
    );
  }

  return (
    <div className="overs-list">
      {[...overs].reverse().map((o, i) => <OverCard key={i} over={o} />)}
    </div>
  );
}
