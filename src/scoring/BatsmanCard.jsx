import { strikeRate } from '../utils/cricket.js';

export default function BatsmanCard({ name, stats, onStrike = false }) {
  if (!stats) return null;
  return (
    <div className={`batsman${onStrike ? ' on-strike' : ''}`}>
      <div className="name">
        {onStrike && <span className="strike-dot" />}
        <span>{name}</span>
      </div>
      <div className="stats">
        <span className="runs">{stats.runs}</span>
        <span> ({stats.balls})</span>
      </div>
      <div className="sub-stats">
        4s {stats.fours} • 6s {stats.sixes} • SR {strikeRate(stats)}
      </div>
    </div>
  );
}
