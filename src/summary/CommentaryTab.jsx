import { ballPillClass, ballLabel, ballCommentaryText } from '../utils/ballHelpers.js';

function buildGroups(inn) {
  const groups = [];

  if (inn.currentOverBalls.length > 0) {
    groups.push({
      overNumber: inn.overs + 1,
      bowler: inn.currentBowlerName,
      runs: inn.currentOverBalls.reduce((s, b) => s + (b.runs || 0), 0),
      wickets: inn.currentOverBalls.filter((b) => b.type === 'wicket').length,
      balls: inn.currentOverBalls,
      inProgress: true,
    });
  }

  for (let i = inn.overHistory.length - 1; i >= 0; i--) {
    groups.push(inn.overHistory[i]);
  }
  return groups;
}

function OverDivider({ group }) {
  return (
    <div className="over-divider">
      <div className="over-divider-label">
        Over {group.overNumber}{group.inProgress ? ' • LIVE' : ''}
      </div>
      <div className="over-divider-meta">
        {group.bowler || '—'} • {group.runs} run{group.runs !== 1 ? 's' : ''}
        {group.wickets > 0 ? `, ${group.wickets} wkt` : ''}
      </div>
    </div>
  );
}

function CommentaryRow({ b }) {
  return (
    <div className="commentary-row">
      <div className={ballPillClass(b)}>{ballLabel(b)}</div>
      <div className="commentary-body">
        <div className="commentary-header">
          <span className="ball-num">{b.over}.{b.ballInOver}</span>
          <span className="ball-meta">{b.bowler || '—'} to {b.striker || '—'}</span>
          <span className="ball-score">{b.scoreAfter || ''}</span>
        </div>
        <div className="commentary-text">{ballCommentaryText(b)}</div>
      </div>
    </div>
  );
}

export default function CommentaryTab({ match, inn }) {
  const groups = buildGroups(inn);
  const hasAny = groups.some((g) => g.balls.length > 0);

  if (!hasAny) {
    return (
      <div className="commentary">
        <div className="empty-state" style={{ padding: '30px 10px' }}>
          <div className="icon">📝</div>
          <div>No balls bowled yet</div>
        </div>
      </div>
    );
  }

  return (
    <div className="commentary">
      {groups.map((g, gi) =>
        g.balls.length === 0 ? null : (
          <div key={gi}>
            <OverDivider group={g} />
            {[...g.balls].reverse().map((b, bi) => (
              <CommentaryRow key={bi} b={b} />
            ))}
          </div>
        ),
      )}
    </div>
  );
}
