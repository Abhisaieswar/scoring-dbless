// Pure cricket-domain helpers — no React, no storage.

export const currentInnings = (match) =>
  match.innings[match.currentInnings - 1];

export const strikeRate = (b) =>
  b.balls === 0 ? '-' : ((b.runs / b.balls) * 100).toFixed(0);

export const economy = (b) =>
  b.balls === 0 ? '-' : (b.runs / (b.balls / 6)).toFixed(2);

export const oversFormat = (balls) =>
  `${Math.floor(balls / 6)}.${balls % 6}`;

export const totalExtras = (inn) =>
  inn.extras.wide + inn.extras.noBall + inn.extras.bye + inn.extras.legBye;

export const formatDismissal = (type, bowler) => {
  switch (type) {
    case 'bowled': return `b ${bowler}`;
    case 'caught': return `c & b ${bowler}`;
    case 'lbw': return `lbw b ${bowler}`;
    case 'run_out': return 'run out';
    case 'stumped': return `st b ${bowler}`;
    default: return type;
  }
};

export const teamPlayers = (match, teamName) =>
  teamName === match.teamA ? match.playersA : match.playersB;

export const battingPlayers = (match, inn) =>
  teamPlayers(match, inn.battingTeam);

export const bowlingPlayers = (match, inn) =>
  teamPlayers(match, inn.bowlingTeam);

export const matchResult = (match) => {
  if (match.status !== 'done' || match.innings.length < 2) return '';
  const first = match.innings[0];
  const second = match.innings[1];
  if (second.runs >= match.target) {
    const teamSize = teamPlayers(match, second.battingTeam).length;
    const wktsLeft = (teamSize - 1) - second.wickets;
    return `${second.battingTeam} won by ${wktsLeft} wicket${wktsLeft !== 1 ? 's' : ''}`;
  }
  if (second.runs === first.runs) return 'Match Tied';
  const margin = first.runs - second.runs;
  return `${first.battingTeam} won by ${margin} run${margin !== 1 ? 's' : ''}`;
};

export const currentRunRate = (inn) => {
  const overs = inn.overs + inn.balls / 6;
  return overs > 0 ? (inn.runs / overs).toFixed(2) : '0.00';
};

export const requiredRunRate = (target, inn, totalOvers) => {
  const need = target - inn.runs;
  const ballsLeft = totalOvers * 6 - (inn.overs * 6 + inn.balls);
  if (ballsLeft <= 0) return '-';
  return (need / (ballsLeft / 6)).toFixed(2);
};

export const ballsLeftInInnings = (inn, totalOvers) =>
  totalOvers * 6 - (inn.overs * 6 + inn.balls);
