// Pure match-state transitions. Each function takes a match and returns a NEW match.
// Cricket rules + scoring logic live here. No DOM, no storage, no React.

import { currentInnings, formatDismissal, teamPlayers } from '../utils/cricket.js';

const clone = (m) => structuredClone(m);

// ---------- Factories ----------
export const makeInnings = (battingTeamName, bowlingTeamName) => ({
  battingTeam: battingTeamName,
  bowlingTeam: bowlingTeamName,
  runs: 0,
  wickets: 0,
  overs: 0,
  balls: 0,
  extras: { wide: 0, noBall: 0, bye: 0, legBye: 0 },
  batsmen: {},
  bowlers: {},
  strikerName: null,
  nonStrikerName: null,
  currentBowlerName: null,
  previousBowlerName: null,
  overHistory: [],
  currentOverBalls: [],
  fallOfWickets: [],
  completed: false,
});

export const createMatch = ({
  teamA, teamB, playersA, playersB, overs, battingFirst, extrasConfig,
}) => {
  const id = 'm_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const firstBat = battingFirst === 'A' ? teamA : teamB;
  const firstBowl = battingFirst === 'A' ? teamB : teamA;
  return {
    id,
    createdAt: Date.now(),
    teamA, teamB, playersA, playersB, overs,
    status: 'live',
    currentInnings: 1,
    target: null,
    extrasConfig,
    battingFirst,
    innings: [makeInnings(firstBat, firstBowl)],
  };
};

// ---------- Mutating helpers (operate on cloned match) ----------
const initBatsman = (inn, name) => {
  if (!inn.batsmen[name]) {
    inn.batsmen[name] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false, howOut: null };
  }
};

const initBowler = (inn, name) => {
  if (!inn.bowlers[name]) {
    inn.bowlers[name] = { balls: 0, runs: 0, wickets: 0, maidens: 0 };
  }
};

// If `name` is a retired batsman, clear the retired flags so they re-enter the field.
const unretireIfNeeded = (inn, name) => {
  const rec = inn.batsmen[name];
  if (rec && rec.retired) {
    rec.retired = false;
    rec.out = false;
    rec.howOut = null;
  }
};

// Is this player available to be picked as a new batsman?
// Either: never batted yet, or previously retired (can return).
export const isAvailableNewBatsman = (inn, name) => {
  if (name === inn.strikerName || name === inn.nonStrikerName) return false;
  const rec = inn.batsmen[name];
  if (!rec) return true;
  if (!rec.out) return false;
  return Boolean(rec.retired);
};

const swapStrike = (inn) => {
  const tmp = inn.strikerName;
  inn.strikerName = inn.nonStrikerName;
  inn.nonStrikerName = tmp;
};

const endOver = (match) => {
  const inn = currentInnings(match);
  const balls = inn.currentOverBalls;
  const runsThisOver = balls.reduce((s, b) => s + (b.runs || 0), 0);
  const wktsThisOver = balls.filter((b) => b.type === 'wicket').length;
  inn.overHistory.push({
    overNumber: inn.overs + 1,
    bowler: inn.currentBowlerName,
    runs: runsThisOver,
    wickets: wktsThisOver,
    balls,
  });
  inn.overs += 1;
  inn.balls = 0;
  inn.currentOverBalls = [];
  swapStrike(inn);
  inn.previousBowlerName = inn.currentBowlerName;
  inn.currentBowlerName = null;
};

const checkInningsEnd = (match) => {
  const inn = currentInnings(match);
  const battingTeamSize = teamPlayers(match, inn.battingTeam).length;
  const allOut = inn.wickets >= battingTeamSize - 1;
  const oversFinished = inn.overs >= match.overs;
  const targetChased =
    match.currentInnings === 2 && match.target !== null && inn.runs >= match.target;

  if (allOut || oversFinished || targetChased) {
    inn.completed = true;
    if (match.currentInnings === 1) {
      match.target = inn.runs + 1;
      match.currentInnings = 2;
      match.innings.push(makeInnings(inn.bowlingTeam, inn.battingTeam));
    } else {
      match.status = 'done';
    }
  }
};

// ---------- Public actions ----------
// Each returns { match, error?: string }. Error means action could not be applied.

export const validateScoreReady = (inn) => {
  if (!inn.strikerName || !inn.nonStrikerName || !inn.currentBowlerName) {
    return 'Set batsmen and bowler first';
  }
  if (inn.completed) return 'Innings is complete';
  return null;
};

export const addRun = (match, runs) => {
  const m = clone(match);
  const inn = currentInnings(m);
  if (m.status === 'done') return { match };
  const err = validateScoreReady(inn);
  if (err) return { match, error: err };

  const strikerAtBall = inn.strikerName;
  const bowlerAtBall = inn.currentBowlerName;

  inn.runs += runs;
  inn.balls += 1;

  const striker = inn.batsmen[strikerAtBall];
  striker.runs += runs;
  striker.balls += 1;
  if (runs === 4) striker.fours += 1;
  if (runs === 6) striker.sixes += 1;

  inn.bowlers[bowlerAtBall].balls += 1;
  inn.bowlers[bowlerAtBall].runs += runs;

  inn.currentOverBalls.push({
    type: 'run',
    runs,
    striker: strikerAtBall,
    bowler: bowlerAtBall,
    over: inn.overs,
    ballInOver: inn.balls,
    scoreAfter: `${inn.runs}/${inn.wickets}`,
  });

  if (runs % 2 === 1) swapStrike(inn);
  if (inn.balls === 6) endOver(m);
  checkInningsEnd(m);

  return { match: m };
};

export const recordExtra = (match, { type, additionalRuns }) => {
  const m = clone(match);
  const inn = currentInnings(m);
  if (m.status === 'done') return { match };
  const err = validateScoreReady(inn);
  if (err) return { match, error: err };
  if (!m.extrasConfig[type]) return { match, error: 'This extra type is disabled' };

  const isWideOrNB = type === 'wide' || type === 'noBall';
  const isLegal = type === 'bye' || type === 'legBye';
  const penalty = isWideOrNB ? 1 : 0;
  const totalRuns = penalty + additionalRuns;

  inn.runs += totalRuns;
  inn.extras[type] += totalRuns;

  if (isWideOrNB) {
    inn.bowlers[inn.currentBowlerName].runs += totalRuns;
  }

  if (isLegal) {
    inn.bowlers[inn.currentBowlerName].balls += 1;
    inn.batsmen[inn.strikerName].balls += 1;
    inn.balls += 1;
  }

  if (type === 'noBall' && additionalRuns > 0) {
    inn.batsmen[inn.strikerName].runs += additionalRuns;
    if (additionalRuns === 4) inn.batsmen[inn.strikerName].fours += 1;
    if (additionalRuns === 6) inn.batsmen[inn.strikerName].sixes += 1;
  }

  inn.currentOverBalls.push({
    type: 'extra',
    extraType: type,
    runs: totalRuns,
    additionalRuns,
    striker: inn.strikerName,
    bowler: inn.currentBowlerName,
    over: inn.overs,
    ballInOver: inn.balls,
    scoreAfter: `${inn.runs}/${inn.wickets}`,
  });

  if (additionalRuns % 2 === 1) swapStrike(inn);
  if (isLegal && inn.balls === 6) endOver(m);
  checkInningsEnd(m);

  return { match: m };
};

export const recordWicket = (
  match,
  { dismissalType, batsmanOut, newBatsman, runsBeforeWicket = 0, newBowler = null }
) => {
  const m = clone(match);
  const inn = currentInnings(m);
  if (m.status === 'done' || inn.completed) return { match };
  if (!batsmanOut) return { match, error: 'Pick a batsman' };

  // Capture who actually faced this delivery BEFORE any strike swap from
  // completed runs. Runs and the "ball faced" count belong to that batter.
  const strikerAtBall = inn.strikerName;

  if (runsBeforeWicket > 0) {
    inn.runs += runsBeforeWicket;
    inn.bowlers[inn.currentBowlerName].runs += runsBeforeWicket;
    inn.batsmen[strikerAtBall].runs += runsBeforeWicket;
    if (runsBeforeWicket % 2 === 1) swapStrike(inn);
  }

  inn.balls += 1;
  inn.wickets += 1;

  // The striker faced the delivery — credit them the ball faced, even if the
  // run-out claimed the non-striker.
  inn.batsmen[strikerAtBall].balls += 1;

  const outRec = inn.batsmen[batsmanOut];
  outRec.out = true;
  outRec.howOut = formatDismissal(dismissalType, inn.currentBowlerName);

  inn.fallOfWickets.push({
    name: batsmanOut,
    runs: outRec.runs,
    balls: outRec.balls,
    atScore: inn.runs,
    atOver: `${inn.overs}.${inn.balls}`,
  });

  if (dismissalType !== 'run_out') {
    inn.bowlers[inn.currentBowlerName].wickets += 1;
  }
  inn.bowlers[inn.currentBowlerName].balls += 1;

  inn.currentOverBalls.push({
    type: 'wicket',
    runs: runsBeforeWicket,
    dismissalType,
    outName: batsmanOut,
    howOut: outRec.howOut,
    striker: strikerAtBall,
    bowler: inn.currentBowlerName,
    over: inn.overs,
    ballInOver: inn.balls,
    scoreAfter: `${inn.runs}/${inn.wickets}`,
  });

  const wasStrikerOut = batsmanOut === inn.strikerName;
  if (newBatsman) {
    initBatsman(inn, newBatsman);
    unretireIfNeeded(inn, newBatsman);
    if (wasStrikerOut) inn.strikerName = newBatsman;
    else inn.nonStrikerName = newBatsman;
  } else if (wasStrikerOut) {
    inn.strikerName = null;
  } else {
    inn.nonStrikerName = null;
  }

  if (inn.balls === 6) endOver(m);

  if (newBowler && !inn.currentBowlerName && newBowler !== inn.previousBowlerName) {
    initBowler(inn, newBowler);
    inn.currentBowlerName = newBowler;
  }

  checkInningsEnd(m);

  return { match: m };
};

export const setStriker = (match, name) => {
  const m = clone(match);
  const inn = currentInnings(m);
  if (inn.strikerName) return { match, error: 'Striker already set' };
  initBatsman(inn, name);
  inn.strikerName = name;
  return { match: m };
};

export const setNonStriker = (match, name) => {
  const m = clone(match);
  const inn = currentInnings(m);
  if (inn.nonStrikerName) return { match, error: 'Non-striker already set' };
  initBatsman(inn, name);
  inn.nonStrikerName = name;
  return { match: m };
};

export const setBowler = (match, name) => {
  const m = clone(match);
  const inn = currentInnings(m);
  if (name === inn.previousBowlerName) {
    return { match, error: 'Same bowler cannot bowl consecutive overs' };
  }
  initBowler(inn, name);
  inn.currentBowlerName = name;
  return { match: m };
};

// Atomic: set striker, non-striker, and bowler in one transaction.
// Used at the start of an innings so React state doesn't batch-collapse 3 sequential calls.
export const startInnings = (match, { striker, nonStriker, bowler }) => {
  if (!striker || !nonStriker || !bowler) {
    return { match, error: 'Pick striker, non-striker and bowler' };
  }
  if (striker === nonStriker) {
    return { match, error: 'Striker and non-striker must differ' };
  }
  const m = clone(match);
  const inn = currentInnings(m);
  if (bowler === inn.previousBowlerName) {
    return { match, error: 'Same bowler cannot bowl consecutive overs' };
  }
  initBatsman(inn, striker);
  initBatsman(inn, nonStriker);
  initBowler(inn, bowler);
  inn.strikerName = striker;
  inn.nonStrikerName = nonStriker;
  inn.currentBowlerName = bowler;
  return { match: m };
};

export const swapBatsmen = (match) => {
  const m = clone(match);
  swapStrike(currentInnings(m));
  return { match: m };
};

// Swap which team is batting in the current innings.
// Only allowed before any ball has been bowled — otherwise stats would be invalid.
export const swapBattingSide = (match) => {
  const m = clone(match);
  const inn = currentInnings(m);

  const noScoring =
    inn.runs === 0 &&
    inn.wickets === 0 &&
    inn.overs === 0 &&
    inn.balls === 0 &&
    inn.currentOverBalls.length === 0 &&
    inn.overHistory.length === 0;

  if (!noScoring) {
    return { match, error: 'Cannot swap teams after balls have been bowled' };
  }

  const tmp = inn.battingTeam;
  inn.battingTeam = inn.bowlingTeam;
  inn.bowlingTeam = tmp;

  // Selections were made from the wrong team — clear them.
  inn.strikerName = null;
  inn.nonStrikerName = null;
  inn.currentBowlerName = null;
  inn.previousBowlerName = null;
  inn.batsmen = {};
  inn.bowlers = {};

  if (m.currentInnings === 1) {
    m.battingFirst = m.battingFirst === 'A' ? 'B' : 'A';
  }

  return { match: m };
};

// Replace a batsman who has NOT yet faced a ball.
// `which` is 'striker' or 'nonStriker'.
export const changeBatter = (match, { which, newName }) => {
  if (!newName) return { match, error: 'Pick a replacement batsman' };
  const m = clone(match);
  const inn = currentInnings(m);
  const oldName = which === 'striker' ? inn.strikerName : inn.nonStrikerName;
  if (!oldName) return { match, error: 'No batsman at that end' };
  const oldRec = inn.batsmen[oldName];
  if (oldRec && oldRec.balls > 0) {
    return { match, error: 'Cannot change after the batsman has faced a ball' };
  }
  const otherName = which === 'striker' ? inn.nonStrikerName : inn.strikerName;
  if (newName === otherName) return { match, error: 'Already at the other end' };

  initBatsman(inn, newName);
  unretireIfNeeded(inn, newName);
  if (which === 'striker') inn.strikerName = newName;
  else inn.nonStrikerName = newName;

  // If the previous batsman never recorded any stats, drop the placeholder so
  // they don't appear as a stale "did not bat" with a 0/0 record.
  if (
    oldRec &&
    oldRec.runs === 0 && oldRec.balls === 0 &&
    oldRec.fours === 0 && oldRec.sixes === 0 &&
    !oldRec.out
  ) {
    delete inn.batsmen[oldName];
  }

  return { match: m };
};

// Mark a currently batting player as retired (out, but eligible to return).
// Does NOT increment the wickets count.
export const retireBatsman = (match, { batsman, newBatsman }) => {
  if (!batsman) return { match, error: 'Pick a batsman to retire' };
  if (!newBatsman) return { match, error: 'Pick a replacement batsman' };
  const m = clone(match);
  const inn = currentInnings(m);

  const rec = inn.batsmen[batsman];
  if (!rec) return { match, error: 'Unknown batsman' };
  if (rec.out) return { match, error: 'Batsman already out' };
  if (batsman !== inn.strikerName && batsman !== inn.nonStrikerName) {
    return { match, error: 'Batsman is not currently batting' };
  }
  if (newBatsman === inn.strikerName || newBatsman === inn.nonStrikerName) {
    return { match, error: 'Replacement is already batting' };
  }

  rec.retired = true;
  rec.out = true;
  rec.howOut = 'retired';

  initBatsman(inn, newBatsman);
  unretireIfNeeded(inn, newBatsman);

  if (batsman === inn.strikerName) inn.strikerName = newBatsman;
  else inn.nonStrikerName = newBatsman;

  return { match: m };
};

export const applyEdit = (match, edits) => {
  const m = clone(match);
  const inn = currentInnings(m);
  if (Number.isFinite(edits.runs)) inn.runs = Math.max(0, edits.runs);
  if (Number.isFinite(edits.wickets)) inn.wickets = Math.max(0, edits.wickets);
  if (Number.isFinite(edits.overs)) inn.overs = Math.max(0, edits.overs);
  if (Number.isFinite(edits.balls)) inn.balls = Math.max(0, Math.min(5, edits.balls));
  if (edits.striker && inn.batsmen[edits.striker]) inn.strikerName = edits.striker;
  if (edits.nonStriker && inn.batsmen[edits.nonStriker]) inn.nonStrikerName = edits.nonStriker;
  return { match: m };
};
