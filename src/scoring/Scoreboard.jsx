import { currentRunRate, requiredRunRate, ballsLeftInInnings } from '../utils/cricket.js';

export default function Scoreboard({ match, inn }) {
  const crr = currentRunRate(inn);
  const isChase = match.currentInnings === 2 && match.target;
  const need = isChase ? match.target - inn.runs : 0;
  const ballsLeft = isChase ? ballsLeftInInnings(inn, match.overs) : 0;
  const rrr = isChase ? requiredRunRate(match.target, inn, match.overs) : null;

  return (
    <div className="scoreboard">
      <div className="teams-row">{inn.battingTeam} batting</div>
      <div className="score-big">{inn.runs}/{inn.wickets}</div>
      <div className="overs">{inn.overs}.{inn.balls} / {match.overs} ov • CRR {crr}</div>
      {isChase && (
        <div className="target">
          Need {need} from {ballsLeft} balls • RRR {rrr}
        </div>
      )}
    </div>
  );
}
