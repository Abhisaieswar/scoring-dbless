import { currentInnings, matchResult } from '../utils/cricket.js';

export default function MatchListItem({ match, onOpen, onDelete }) {
  const inn = currentInnings(match);
  const score = `${inn.runs}/${inn.wickets} (${inn.overs}.${inn.balls})`;
  const subtitle =
    match.status === 'done'
      ? matchResult(match)
      : `Innings ${match.currentInnings} • ${score}`;

  return (
    <div className="match-list-item">
      <div className="info" onClick={onOpen}>
        <div className="teams">{match.teamA} vs {match.teamB}</div>
        <div className="meta">{match.overs} overs • {subtitle}</div>
      </div>
      <span className={`status ${match.status === 'done' ? 'done' : 'live'}`}>
        {match.status}
      </span>
      <button
        className="btn-danger"
        style={{ marginLeft: 8 }}
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
      >
        Delete
      </button>
    </div>
  );
}
