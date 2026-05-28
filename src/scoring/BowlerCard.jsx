import { economy, oversFormat } from '../utils/cricket.js';

export default function BowlerCard({ name, stats }) {
  if (!stats) return null;
  return (
    <div className="bowler-card">
      <div style={{ flex: 1 }}>
        <div className="label-small">Bowler</div>
        <div className="name">{name}</div>
        <div className="stats">
          {oversFormat(stats.balls)} - {stats.maidens} - {stats.runs} - {stats.wickets}
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div className="label-small">Econ</div>
        <div className="name">{economy(stats)}</div>
      </div>
    </div>
  );
}
