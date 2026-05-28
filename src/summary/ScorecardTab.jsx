import { battingPlayers, strikeRate, economy, oversFormat, totalExtras } from '../utils/cricket.js';

function BattingTable({ match, inn }) {
  const players = battingPlayers(match, inn);
  const batted = players.filter((p) => inn.batsmen[p]);
  return (
    <table>
      <thead>
        <tr>
          <th>Batsman</th>
          <th className="num">R</th>
          <th className="num">B</th>
          <th className="num">4s</th>
          <th className="num">6s</th>
          <th className="num">SR</th>
        </tr>
      </thead>
      <tbody>
        {batted.map((p) => {
          const b = inn.batsmen[p];
          const status = b.out ? b.howOut : 'not out';
          return (
            <tr key={p}>
              <td>
                <span>{p}</span>
                <div className="out-info">{status}</div>
              </td>
              <td className="num">{b.runs}</td>
              <td className="num">{b.balls}</td>
              <td className="num">{b.fours}</td>
              <td className="num">{b.sixes}</td>
              <td className="num">{strikeRate(b)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function YetToBat({ match, inn }) {
  const players = battingPlayers(match, inn);
  const yet = players.filter((p) => !inn.batsmen[p]);
  if (yet.length === 0) return null;
  const label = inn.completed ? 'Did not bat' : 'Yet to bat';
  return (
    <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-dim)' }}>
      {label}: {yet.join(', ')}
    </div>
  );
}

function BowlingTable({ inn }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Bowler</th>
          <th className="num">O</th>
          <th className="num">R</th>
          <th className="num">W</th>
          <th className="num">Econ</th>
        </tr>
      </thead>
      <tbody>
        {Object.entries(inn.bowlers).map(([name, b]) => (
          <tr key={name}>
            <td>{name}</td>
            <td className="num">{oversFormat(b.balls)}</td>
            <td className="num">{b.runs}</td>
            <td className="num">{b.wickets}</td>
            <td className="num">{economy(b)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function ScorecardTab({ match, inn }) {
  const ex = inn.extras;
  return (
    <div className="card full-scorecard">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>{inn.battingTeam}</div>
        <div style={{ fontSize: 14 }}>
          {inn.runs}/{inn.wickets} ({inn.overs}.{inn.balls})
        </div>
      </div>

      <h4>Batting</h4>
      <BattingTable match={match} inn={inn} />

      <YetToBat match={match} inn={inn} />

      <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-dim)' }}>
        Extras: {totalExtras(inn)} (wd {ex.wide}, nb {ex.noBall}, b {ex.bye}, lb {ex.legBye})
      </div>

      <h4>Bowling</h4>
      <BowlingTable inn={inn} />

      {inn.fallOfWickets.length > 0 && (
        <>
          <h4>Fall of Wickets</h4>
          <div style={{ fontSize: 13, color: 'var(--text-dim)' }}>
            {inn.fallOfWickets
              .map((f, i) => `${f.atScore}/${i + 1} (${f.name}, ${f.atOver})`)
              .join('  •  ')}
          </div>
        </>
      )}
    </div>
  );
}
