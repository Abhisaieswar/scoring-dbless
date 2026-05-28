// Cricket Scorer - Local-only mobile-first app
// All state persisted to localStorage. No network calls.

const STORAGE_KEY = 'cricket_scorer_matches_v1';

// ---------- Storage ----------
const Store = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  },
  save(matches) { localStorage.setItem(STORAGE_KEY, JSON.stringify(matches)); },
  get(id) { return this.load().find(m => m.id === id); },
  upsert(match) {
    const all = this.load();
    const idx = all.findIndex(m => m.id === match.id);
    if (idx >= 0) all[idx] = match; else all.push(match);
    this.save(all);
  },
  remove(id) { this.save(this.load().filter(m => m.id !== id)); },
  clear() { localStorage.removeItem(STORAGE_KEY); }
};

// ---------- Undo (in-memory per match) ----------
function cloneMatch(m) { return JSON.parse(JSON.stringify(m)); }

const UndoStack = {
  stacks: {},
  push(match) {
    if (!this.stacks[match.id]) this.stacks[match.id] = [];
    this.stacks[match.id].push(cloneMatch(match));
    if (this.stacks[match.id].length > 30) this.stacks[match.id].shift();
  },
  pop(id) {
    const s = this.stacks[id];
    if (!s || s.length === 0) return null;
    return s.pop();
  },
  size(id) { return (this.stacks[id] || []).length; },
  clear(id) { delete this.stacks[id]; }
};

function snapshot(match) { UndoStack.push(match); }

// ---------- State / Router ----------
const State = {
  view: 'home',
  currentMatchId: null,
  modal: null,
};

function navigate(view, matchId = null) {
  // Reset summary tab state when leaving/entering summary or switching match
  if (view !== 'summary' || matchId !== State.currentMatchId) {
    SummaryState.inningsIndex = null;
    SummaryState.tab = 'commentary';
  }
  State.view = view;
  State.currentMatchId = matchId;
  render();
}

// ---------- Match factory ----------
function newMatch({ teamA, teamB, playersA, playersB, overs, battingFirst, extrasConfig }) {
  const id = 'm_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  return {
    id,
    createdAt: Date.now(),
    teamA, teamB,
    playersA, playersB,
    overs,
    status: 'live',
    currentInnings: 1,
    target: null,
    extrasConfig,
    innings: [
      makeInnings(battingFirst === 'A' ? teamA : teamB, battingFirst === 'A' ? teamB : teamA),
    ],
    battingFirst,
  };
}

function makeInnings(battingTeamName, bowlingTeamName) {
  return {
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
  };
}

function currentInnings(match) { return match.innings[match.currentInnings - 1]; }

// ---------- Cricket logic ----------
function addRun(match, runs) {
  const inn = currentInnings(match);
  if (inn.completed || match.status === 'done') return;
  if (!inn.strikerName || !inn.nonStrikerName || !inn.currentBowlerName) {
    toast('Set batsmen and bowler first');
    return;
  }

  snapshot(match);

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

  if (inn.balls === 6) endOver(match);
  checkInningsEnd(match);
  Store.upsert(match);
  render();
}

function recordExtra(match, { type, additionalRuns }) {
  const inn = currentInnings(match);
  if (inn.completed || match.status === 'done') return;
  if (!inn.strikerName || !inn.nonStrikerName || !inn.currentBowlerName) {
    toast('Set batsmen and bowler first');
    return;
  }
  if (!match.extrasConfig[type]) {
    toast('This extra type is disabled');
    return;
  }

  snapshot(match);

  const isWideOrNB = (type === 'wide' || type === 'noBall');
  const isLegal = (type === 'bye' || type === 'legBye');
  const penalty = isWideOrNB ? 1 : 0;
  const totalRuns = penalty + additionalRuns;

  inn.runs += totalRuns;
  inn.extras[type] += totalRuns;

  // Bowler is charged for wides and no-balls (full amount) but not byes/leg-byes
  if (isWideOrNB) {
    inn.bowlers[inn.currentBowlerName].runs += totalRuns;
  }

  // Bowler's legal balls only increment on a legal delivery (bye/leg-bye are legal)
  if (isLegal) {
    inn.bowlers[inn.currentBowlerName].balls += 1;
  }

  // No-ball: additional runs are off the bat -> credited to striker (no ball faced)
  if (type === 'noBall' && additionalRuns > 0) {
    inn.batsmen[inn.strikerName].runs += additionalRuns;
    if (additionalRuns === 4) inn.batsmen[inn.strikerName].fours += 1;
    if (additionalRuns === 6) inn.batsmen[inn.strikerName].sixes += 1;
  }

  // Bye/leg-bye: striker faces a ball (no runs credited to him)
  if (isLegal) {
    inn.batsmen[inn.strikerName].balls += 1;
  }

  if (isLegal) inn.balls += 1;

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

  // Strike rotates on odd additional runs (penalty alone never rotates)
  if (additionalRuns % 2 === 1) swapStrike(inn);

  if (isLegal && inn.balls === 6) endOver(match);
  checkInningsEnd(match);
  Store.upsert(match);
  render();
}

function recordWicket(match, { dismissalType, batsmanOut, newBatsman, runsBeforeWicket = 0, newBowler = null }) {
  const inn = currentInnings(match);
  if (inn.completed || match.status === 'done') return;

  snapshot(match);

  if (runsBeforeWicket > 0) {
    inn.runs += runsBeforeWicket;
    inn.bowlers[inn.currentBowlerName].runs += runsBeforeWicket;
    inn.batsmen[inn.strikerName].runs += runsBeforeWicket;
    if (runsBeforeWicket % 2 === 1) swapStrike(inn);
  }

  inn.balls += 1;
  inn.wickets += 1;

  const outName = batsmanOut;
  const outRec = inn.batsmen[outName];
  outRec.balls += 1;
  outRec.out = true;
  outRec.howOut = formatDismissal(dismissalType, inn.currentBowlerName);

  inn.fallOfWickets.push({
    name: outName,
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
    outName,
    howOut: outRec.howOut,
    striker: inn.strikerName,
    bowler: inn.currentBowlerName,
    over: inn.overs,
    ballInOver: inn.balls,
    scoreAfter: `${inn.runs}/${inn.wickets}`,
  });

  const wasStrikerOut = (outName === inn.strikerName);
  if (newBatsman) {
    if (!inn.batsmen[newBatsman]) initBatsman(inn, newBatsman);
    if (wasStrikerOut) inn.strikerName = newBatsman;
    else inn.nonStrikerName = newBatsman;
  } else {
    if (wasStrikerOut) inn.strikerName = null;
    else inn.nonStrikerName = null;
  }

  if (inn.balls === 6) endOver(match);
  // After endOver, currentBowlerName is null. If caller pre-selected the next bowler, set it now.
  if (newBowler && !inn.currentBowlerName && newBowler !== inn.previousBowlerName) {
    initBowler(inn, newBowler);
    inn.currentBowlerName = newBowler;
  }
  checkInningsEnd(match);
  Store.upsert(match);
  render();
}

function formatDismissal(type, bowler) {
  switch (type) {
    case 'bowled': return `b ${bowler}`;
    case 'caught': return `c & b ${bowler}`;
    case 'lbw': return `lbw b ${bowler}`;
    case 'run_out': return `run out`;
    case 'stumped': return `st b ${bowler}`;
    default: return type;
  }
}

function endOver(match) {
  const inn = currentInnings(match);
  const balls = inn.currentOverBalls;
  const runsThisOver = balls.reduce((s, b) => s + (b.runs || 0), 0);
  const wktsThisOver = balls.filter(b => b.type === 'wicket').length;
  const overNumber = inn.overs + 1;

  inn.overs += 1;
  inn.balls = 0;
  inn.overHistory.push({
    overNumber,
    bowler: inn.currentBowlerName,
    runs: runsThisOver,
    wickets: wktsThisOver,
    balls,
  });
  inn.currentOverBalls = [];
  swapStrike(inn);
  inn.previousBowlerName = inn.currentBowlerName;
  inn.currentBowlerName = null;
  toast('Over ended. Choose next bowler.');
}

function swapStrike(inn) {
  const tmp = inn.strikerName;
  inn.strikerName = inn.nonStrikerName;
  inn.nonStrikerName = tmp;
}

function initBatsman(inn, name) {
  if (!inn.batsmen[name]) {
    inn.batsmen[name] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false, howOut: null };
  }
}

function initBowler(inn, name) {
  if (!inn.bowlers[name]) {
    inn.bowlers[name] = { balls: 0, runs: 0, wickets: 0, maidens: 0 };
  }
}

function checkInningsEnd(match) {
  const inn = currentInnings(match);
  const battingTeamSize = (inn.battingTeam === match.teamA ? match.playersA : match.playersB).length;
  const allOut = inn.wickets >= battingTeamSize - 1;
  const oversFinished = inn.overs >= match.overs;
  const targetChased = match.currentInnings === 2 && match.target !== null && inn.runs >= match.target;

  if (allOut || oversFinished || targetChased) {
    inn.completed = true;
    if (match.currentInnings === 1) {
      match.target = inn.runs + 1;
      match.currentInnings = 2;
      match.innings.push(makeInnings(inn.bowlingTeam, inn.battingTeam));
      toast(`Innings ended. Target: ${match.target}`);
    } else {
      match.status = 'done';
      toast('Match completed!');
    }
  }
}

function matchResult(match) {
  if (match.status !== 'done' || match.innings.length < 2) return '';
  const first = match.innings[0];
  const second = match.innings[1];
  if (second.runs >= match.target) {
    const wktsLeft = ((second.battingTeam === match.teamA ? match.playersA : match.playersB).length - 1) - second.wickets;
    return `${second.battingTeam} won by ${wktsLeft} wicket${wktsLeft !== 1 ? 's' : ''}`;
  } else if (second.runs === first.runs) {
    return 'Match Tied';
  } else {
    const margin = first.runs - second.runs;
    return `${first.battingTeam} won by ${margin} run${margin !== 1 ? 's' : ''}`;
  }
}

function undoLastAction(matchId) {
  const prev = UndoStack.pop(matchId);
  if (!prev) { toast('Nothing to undo'); return; }
  Store.upsert(prev);
  render();
}

function applyEdit(match, edits) {
  snapshot(match);
  const inn = currentInnings(match);
  if (Number.isFinite(edits.runs)) inn.runs = Math.max(0, edits.runs);
  if (Number.isFinite(edits.wickets)) inn.wickets = Math.max(0, edits.wickets);
  if (Number.isFinite(edits.overs)) inn.overs = Math.max(0, edits.overs);
  if (Number.isFinite(edits.balls)) inn.balls = Math.max(0, Math.min(5, edits.balls));
  if (edits.striker && inn.batsmen[edits.striker]) inn.strikerName = edits.striker;
  if (edits.nonStriker && inn.batsmen[edits.nonStriker]) inn.nonStrikerName = edits.nonStriker;
  Store.upsert(match);
  State.modal = null;
  render();
  toast('Score updated');
}

// ---------- Stats helpers ----------
function strikeRate(b) { return b.balls === 0 ? '-' : ((b.runs / b.balls) * 100).toFixed(0); }
function economy(b) { return b.balls === 0 ? '-' : (b.runs / (b.balls / 6)).toFixed(2); }
function totalExtras(inn) { return inn.extras.wide + inn.extras.noBall + inn.extras.bye + inn.extras.legBye; }

// ---------- DOM helpers ----------
const app = document.getElementById('app');

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'onclick') node.addEventListener('click', v);
    else if (k === 'oninput') node.addEventListener('input', v);
    else if (k === 'onchange') node.addEventListener('change', v);
    else if (k === 'html') node.innerHTML = v;
    else node.setAttribute(k, v);
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') node.appendChild(document.createTextNode(String(child)));
    else node.appendChild(child);
  }
  return node;
}

function render() {
  app.innerHTML = '';
  if (State.view === 'home') renderHome();
  else if (State.view === 'setup') renderSetup();
  else if (State.view === 'scoring') renderScoring();
  else if (State.view === 'summary') renderSummary();
  if (State.modal) renderModal();
}

// ---------- Home ----------
function renderHome() {
  const matches = Store.load().sort((a, b) => b.createdAt - a.createdAt);

  app.appendChild(el('div', { class: 'header' }, [
    el('h1', {}, 'Cricket Scorer'),
    matches.length > 0 ? el('button', { class: 'btn-ghost', onclick: confirmClearAll }, 'Clear All') : null,
  ]));

  app.appendChild(el('button', { class: 'btn-primary', onclick: () => navigate('setup') }, '+ New Match'));

  const list = el('div', { style: 'margin-top: 20px;' });
  if (matches.length === 0) {
    list.appendChild(el('div', { class: 'empty-state' }, [
      el('div', { class: 'icon' }, '🏏'),
      el('div', {}, 'No matches yet'),
      el('div', { style: 'font-size:12px; margin-top:6px;' }, 'Tap "New Match" to begin'),
    ]));
  } else {
    matches.forEach(m => list.appendChild(renderMatchListItem(m)));
  }
  app.appendChild(list);
}

function renderMatchListItem(m) {
  const inn = currentInnings(m);
  const score = `${inn.runs}/${inn.wickets} (${inn.overs}.${inn.balls})`;
  const subtitle = m.status === 'done' ? matchResult(m) : `Innings ${m.currentInnings} • ${score}`;

  return el('div', { class: 'match-list-item' }, [
    el('div', { class: 'info', onclick: () => navigate(m.status === 'done' ? 'summary' : 'scoring', m.id) }, [
      el('div', { class: 'teams' }, `${m.teamA} vs ${m.teamB}`),
      el('div', { class: 'meta' }, `${m.overs} overs • ${subtitle}`),
    ]),
    el('span', { class: 'status ' + (m.status === 'done' ? 'done' : 'live') }, m.status),
    el('button', { class: 'btn-danger', style: 'margin-left:8px;', onclick: (e) => { e.stopPropagation(); confirmDelete(m); } }, 'Delete'),
  ]);
}

function confirmDelete(m) {
  State.modal = {
    type: 'confirm',
    title: 'Delete match?',
    body: `${m.teamA} vs ${m.teamB} will be permanently removed.`,
    confirmText: 'Delete',
    onConfirm: () => {
      Store.remove(m.id);
      UndoStack.clear(m.id);
      State.modal = null;
      navigate('home');
    },
  };
  render();
}

function confirmClearAll() {
  State.modal = {
    type: 'confirm',
    title: 'Delete ALL matches?',
    body: 'All stored match data will be erased from this device.',
    confirmText: 'Delete All',
    onConfirm: () => {
      Store.clear();
      UndoStack.stacks = {};
      State.modal = null;
      render();
    },
  };
  render();
}

// ---------- Setup ----------
const SetupState = {
  teamA: 'Team A',
  teamB: 'Team B',
  playersA: ['', '', ''],
  playersB: ['', '', ''],
  overs: 5,
  battingFirst: 'A',
  extrasConfig: { wide: true, noBall: true, bye: true, legBye: true },
};

function resetSetup() {
  SetupState.teamA = 'Team A';
  SetupState.teamB = 'Team B';
  SetupState.playersA = ['', '', ''];
  SetupState.playersB = ['', '', ''];
  SetupState.overs = 5;
  SetupState.battingFirst = 'A';
  SetupState.extrasConfig = { wide: true, noBall: true, bye: true, legBye: true };
}

function renderSetup() {
  app.appendChild(el('div', { class: 'header' }, [
    el('button', { class: 'back-btn', onclick: () => navigate('home') }, '←'),
    el('h1', {}, 'New Match'),
    el('div', { style: 'width:30px;' }),
  ]));

  app.appendChild(el('div', { class: 'card' }, [
    el('div', { class: 'field' }, [
      el('label', {}, 'Team A Name'),
      el('input', { type: 'text', value: SetupState.teamA, oninput: (e) => SetupState.teamA = e.target.value }),
    ]),
    el('div', { class: 'field' }, [
      el('label', {}, 'Team B Name'),
      el('input', { type: 'text', value: SetupState.teamB, oninput: (e) => SetupState.teamB = e.target.value }),
    ]),
    el('div', { class: 'field' }, [
      el('label', {}, 'Overs per innings'),
      el('input', { type: 'number', min: '1', max: '50', value: String(SetupState.overs), oninput: (e) => SetupState.overs = parseInt(e.target.value) || 1 }),
    ]),
    el('div', { class: 'field' }, [
      el('label', {}, 'Batting first'),
      el('div', { class: 'option-list' }, [
        el('div', { class: 'option-row' + (SetupState.battingFirst === 'A' ? ' selected' : ''), onclick: () => { SetupState.battingFirst = 'A'; render(); } }, [
          el('span', {}, SetupState.teamA),
        ]),
        el('div', { class: 'option-row' + (SetupState.battingFirst === 'B' ? ' selected' : ''), onclick: () => { SetupState.battingFirst = 'B'; render(); } }, [
          el('span', {}, SetupState.teamB),
        ]),
      ]),
    ]),
  ]));

  // Extras config
  app.appendChild(extrasConfigCard());

  app.appendChild(playerSection('A'));
  app.appendChild(playerSection('B'));

  app.appendChild(el('button', { class: 'btn-primary', onclick: startMatch }, 'Start Match'));
}

function extrasConfigCard() {
  const types = [
    { key: 'wide', label: 'Wides', hint: '+1 penalty, ball not counted' },
    { key: 'noBall', label: 'No-balls', hint: '+1 penalty, ball not counted' },
    { key: 'bye', label: 'Byes', hint: 'Runs added to extras, ball counted' },
    { key: 'legBye', label: 'Leg-byes', hint: 'Runs added to extras, ball counted' },
  ];
  return el('div', { class: 'card team-section' }, [
    el('h3', {}, 'Extras Rules'),
    el('div', { style: 'font-size:12px; color:var(--text-dim); margin-bottom:10px;' }, 'Toggle which extras count in this match.'),
    el('div', { class: 'option-list' }, types.map(t =>
      el('div', {
        class: 'option-row toggle-row',
        onclick: () => { SetupState.extrasConfig[t.key] = !SetupState.extrasConfig[t.key]; render(); }
      }, [
        el('div', { style: 'flex:1;' }, [
          el('div', {}, t.label),
          el('div', { style: 'font-size:11px; color:var(--text-dim); margin-top:2px;' }, t.hint),
        ]),
        el('span', {
          class: 'toggle-pill ' + (SetupState.extrasConfig[t.key] ? 'on' : 'off')
        }, SetupState.extrasConfig[t.key] ? 'ON' : 'OFF'),
      ])
    )),
  ]);
}

function playerSection(team) {
  const teamName = team === 'A' ? SetupState.teamA : SetupState.teamB;
  const list = team === 'A' ? SetupState.playersA : SetupState.playersB;

  const rows = list.map((p, i) => el('div', { class: 'player-row' }, [
    el('input', { type: 'text', placeholder: `Player ${i + 1}`, value: p, oninput: (e) => list[i] = e.target.value }),
    list.length > 2 ? el('button', { class: 'remove-btn', onclick: () => { list.splice(i, 1); render(); } }, '×') : null,
  ]));

  return el('div', { class: 'card team-section' }, [
    el('h3', {}, teamName + ' Players'),
    el('div', { class: 'player-list' }, rows),
    el('button', { class: 'btn-secondary', onclick: () => { list.push(''); render(); } }, '+ Add Player'),
  ]);
}

function startMatch() {
  const a = SetupState.teamA.trim();
  const b = SetupState.teamB.trim();
  const pa = SetupState.playersA.map(p => p.trim()).filter(Boolean);
  const pb = SetupState.playersB.map(p => p.trim()).filter(Boolean);

  if (!a || !b) return toast('Enter both team names');
  if (pa.length < 2) return toast(`Add at least 2 players for ${a}`);
  if (pb.length < 2) return toast(`Add at least 2 players for ${b}`);
  if (!SetupState.overs || SetupState.overs < 1) return toast('Set overs');

  const match = newMatch({
    teamA: a, teamB: b,
    playersA: pa, playersB: pb,
    overs: SetupState.overs,
    battingFirst: SetupState.battingFirst,
    extrasConfig: { ...SetupState.extrasConfig },
  });

  Store.upsert(match);
  resetSetup();
  navigate('scoring', match.id);
}

// ---------- Scoring ----------
function renderScoring() {
  const match = Store.get(State.currentMatchId);
  if (!match) { navigate('home'); return; }
  const inn = currentInnings(match);

  app.appendChild(el('div', { class: 'header' }, [
    el('button', { class: 'back-btn', onclick: () => navigate('home') }, '←'),
    el('h1', {}, `${match.teamA} vs ${match.teamB}`),
    el('button', { class: 'btn-ghost', onclick: () => navigate('summary', match.id) }, '📊'),
  ]));

  if (match.currentInnings === 2 && match.target) {
    app.appendChild(el('div', { class: 'innings-banner' }, `Innings 2 • Target: ${match.target}`));
  }

  // Scoreboard
  const sb = el('div', { class: 'scoreboard' });
  sb.appendChild(el('div', { class: 'teams-row' }, `${inn.battingTeam} batting`));
  sb.appendChild(el('div', { class: 'score-big' }, `${inn.runs}/${inn.wickets}`));
  const crr = inn.balls + inn.overs > 0 ? (inn.runs / (inn.overs + inn.balls / 6)).toFixed(2) : '0.00';
  sb.appendChild(el('div', { class: 'overs' }, `${inn.overs}.${inn.balls} / ${match.overs} ov • CRR ${crr}`));
  if (match.currentInnings === 2 && match.target) {
    const need = match.target - inn.runs;
    const ballsLeft = (match.overs * 6) - (inn.overs * 6 + inn.balls);
    const rrr = ballsLeft > 0 ? ((need / (ballsLeft / 6)).toFixed(2)) : '-';
    sb.appendChild(el('div', { class: 'target' }, `Need ${need} from ${ballsLeft} balls • RRR ${rrr}`));
  }
  app.appendChild(sb);

  if (!inn.strikerName || !inn.nonStrikerName) {
    app.appendChild(renderBatsmenSetup(match, inn));
    return;
  }

  if (!inn.currentBowlerName) {
    app.appendChild(renderBowlerSetup(match, inn));
    return;
  }

  const batsmenRow = el('div', { class: 'batsmen-row' });
  batsmenRow.appendChild(renderBatsmanCard(inn, inn.strikerName, true));
  batsmenRow.appendChild(renderBatsmanCard(inn, inn.nonStrikerName, false));
  app.appendChild(batsmenRow);

  app.appendChild(renderBowlerCard(inn));
  app.appendChild(renderThisOver(inn));

  // Run buttons
  const runs = el('div', { class: 'run-grid' });
  [0, 1, 2, 3, 4, 6].forEach(r => {
    const cls = 'run-btn' + (r === 4 ? ' four' : r === 6 ? ' six' : '');
    runs.appendChild(el('button', { class: cls, onclick: () => addRun(match, r) }, String(r)));
  });
  app.appendChild(runs);

  // Wicket + Extras row
  app.appendChild(el('div', { class: 'action-row' }, [
    el('button', { class: 'run-btn wicket', onclick: () => openWicketModal(match) }, 'WICKET'),
    el('button', { class: 'run-btn extras', onclick: () => openExtrasModal(match) }, 'EXTRAS'),
  ]));

  // Swap / Change Bowler
  app.appendChild(el('div', { class: 'action-row' }, [
    el('button', { class: 'action-btn', onclick: () => { swapStrike(inn); Store.upsert(match); render(); } }, '↔ Swap Batsmen'),
    el('button', { class: 'action-btn', onclick: () => openChangeBowlerModal(match) }, '🔄 Change Bowler'),
  ]));

  // Undo + Edit
  const undoCount = UndoStack.size(match.id);
  app.appendChild(el('div', { class: 'action-row' }, [
    el('button', {
      class: 'action-btn' + (undoCount === 0 ? ' disabled' : ''),
      onclick: () => undoLastAction(match.id),
    }, `↶ Undo${undoCount > 0 ? ` (${undoCount})` : ''}`),
    el('button', { class: 'action-btn', onclick: () => openEditModal(match) }, '✎ Edit Score'),
  ]));

  app.appendChild(el('button', { class: 'btn-ghost', style: 'width:100%; margin-top:8px;', onclick: () => navigate('summary', match.id) }, 'View Full Scorecard'));
}

function renderBatsmanCard(inn, name, isStriker) {
  const b = inn.batsmen[name];
  return el('div', { class: 'batsman' + (isStriker ? ' on-strike' : '') }, [
    el('div', { class: 'name' }, [
      isStriker ? el('span', { class: 'strike-dot' }) : null,
      el('span', {}, name),
    ]),
    el('div', { class: 'stats' }, [
      el('span', { class: 'runs' }, String(b.runs)),
      el('span', {}, ` (${b.balls})`),
    ]),
    el('div', { class: 'sub-stats' }, `4s ${b.fours} • 6s ${b.sixes} • SR ${strikeRate(b)}`),
  ]);
}

function renderBowlerCard(inn) {
  const b = inn.bowlers[inn.currentBowlerName];
  const o = Math.floor(b.balls / 6) + '.' + (b.balls % 6);
  return el('div', { class: 'bowler-card' }, [
    el('div', { style: 'flex:1;' }, [
      el('div', { class: 'label-small' }, 'Bowler'),
      el('div', { class: 'name' }, inn.currentBowlerName),
      el('div', { class: 'stats' }, `${o} - ${b.maidens} - ${b.runs} - ${b.wickets}`),
    ]),
    el('div', { style: 'text-align:right;' }, [
      el('div', { class: 'label-small' }, 'Econ'),
      el('div', { class: 'name' }, economy(b)),
    ]),
  ]);
}

function renderThisOver(inn) {
  const balls = inn.currentOverBalls;
  const wrap = el('div', { class: 'this-over' });
  wrap.appendChild(el('div', { class: 'label-small' }, `This Over (${inn.balls}/6 legal)`));
  const list = el('div', { class: 'balls' });
  if (balls.length === 0) {
    list.appendChild(el('span', { style: 'font-size:12px; color:var(--text-dim);' }, 'No balls yet'));
  } else {
    balls.forEach(b => {
      if (b.type === 'wicket') list.appendChild(el('div', { class: 'ball wicket' }, 'W'));
      else if (b.type === 'extra') {
        const labels = { wide: 'Wd', noBall: 'Nb', bye: 'B', legBye: 'Lb' };
        const cls = 'ball extra';
        const node = el('div', { class: cls });
        node.appendChild(el('span', { class: 'extra-label' }, labels[b.extraType]));
        if (b.runs > (b.extraType === 'wide' || b.extraType === 'noBall' ? 1 : 0)) {
          node.appendChild(el('span', { class: 'extra-runs' }, String(b.runs)));
        }
        list.appendChild(node);
      } else {
        const cls = 'ball ' + (b.runs === 0 ? 'dot' : b.runs === 4 ? 'four' : b.runs === 6 ? 'six' : '');
        list.appendChild(el('div', { class: cls }, b.runs === 0 ? '•' : String(b.runs)));
      }
    });
  }
  wrap.appendChild(list);
  return wrap;
}

function renderBatsmenSetup(match, inn) {
  const teamPlayers = inn.battingTeam === match.teamA ? match.playersA : match.playersB;
  const available = teamPlayers.filter(p => !inn.batsmen[p] || !inn.batsmen[p].out);

  const wrap = el('div', { class: 'card' });
  wrap.appendChild(el('h3', { style: 'margin-bottom:12px;' }, !inn.strikerName ? 'Select Striker' : 'Select Non-Striker'));

  const list = el('div', { class: 'option-list' });
  available.forEach(p => {
    if (p === inn.strikerName || p === inn.nonStrikerName) return;
    list.appendChild(el('div', { class: 'option-row', onclick: () => {
      initBatsman(inn, p);
      if (!inn.strikerName) inn.strikerName = p;
      else inn.nonStrikerName = p;
      Store.upsert(match);
      render();
    } }, p));
  });
  wrap.appendChild(list);
  return wrap;
}

function renderBowlerSetup(match, inn) {
  const teamPlayers = inn.bowlingTeam === match.teamA ? match.playersA : match.playersB;

  const wrap = el('div', { class: 'card' });
  wrap.appendChild(el('h3', { style: 'margin-bottom:12px;' }, 'Select Bowler'));

  const list = el('div', { class: 'option-list' });
  teamPlayers.forEach(p => {
    const isPrev = (p === inn.previousBowlerName);
    const row = el('div', {
      class: 'option-row',
      onclick: () => {
        if (isPrev) { toast('Same bowler cannot bowl consecutive overs'); return; }
        initBowler(inn, p);
        inn.currentBowlerName = p;
        Store.upsert(match);
        render();
      }
    }, [
      el('span', {}, p),
      isPrev ? el('span', { style: 'margin-left:auto; font-size:11px; color:var(--text-dim);' }, 'bowled previous over') : null,
    ]);
    if (isPrev) row.style.opacity = '0.4';
    list.appendChild(row);
  });
  wrap.appendChild(list);
  return wrap;
}

// ---------- Wicket modal ----------
function openWicketModal(match) {
  const inn = currentInnings(match);
  const teamPlayers = inn.battingTeam === match.teamA ? match.playersA : match.playersB;
  const dismissedOrCurrent = new Set([
    ...Object.entries(inn.batsmen).filter(([_, b]) => b.out).map(([n]) => n),
    inn.strikerName, inn.nonStrikerName,
  ]);
  const availableNew = teamPlayers.filter(p => !dismissedOrCurrent.has(p));

  // Will this wicket end the over / innings?
  const battingTeamSize = teamPlayers.length;
  const willBeAllOut = (inn.wickets + 1) >= battingTeamSize - 1;
  const willEndOver = inn.balls === 5; // ball will become 6
  const willEndOversIfOverEnds = (inn.overs + 1) >= match.overs;
  const willEndInnings = willBeAllOut || (willEndOver && willEndOversIfOverEnds);

  // Bowlers for next over (exclude current bowler so they can't bowl consecutive overs)
  const bowlingTeamPlayers = inn.bowlingTeam === match.teamA ? match.playersA : match.playersB;
  const availableBowlers = bowlingTeamPlayers.filter(p => p !== inn.currentBowlerName);
  const showBowlerPicker = willEndOver && !willEndInnings;

  State.modal = {
    type: 'wicket',
    data: {
      dismissalType: 'bowled',
      batsmanOut: inn.strikerName,
      newBatsman: availableNew[0] || '',
      availableNew,
      showBowlerPicker,
      availableBowlers,
      newBowler: showBowlerPicker ? (availableBowlers[0] || '') : null,
      willEndInnings,
    },
    onConfirm: () => {
      const d = State.modal.data;
      recordWicket(match, {
        dismissalType: d.dismissalType,
        batsmanOut: d.batsmanOut,
        newBatsman: d.willEndInnings ? null : d.newBatsman,
        newBowler: d.showBowlerPicker ? d.newBowler : null,
      });
      State.modal = null;
    }
  };
  render();
}

function renderWicketModal(match) {
  const inn = currentInnings(match);
  const d = State.modal.data;

  const dismissalOptions = [
    { value: 'bowled', label: 'Bowled' },
    { value: 'caught', label: 'Caught' },
    { value: 'lbw', label: 'LBW' },
    { value: 'run_out', label: 'Run Out' },
    { value: 'stumped', label: 'Stumped' },
  ];

  return el('div', { class: 'modal' }, [
    el('h2', {}, 'Wicket'),
    el('div', { class: 'field' }, [
      el('label', {}, 'How out'),
      el('div', { class: 'option-list' }, dismissalOptions.map(opt =>
        el('div', {
          class: 'option-row' + (d.dismissalType === opt.value ? ' selected' : ''),
          onclick: () => { d.dismissalType = opt.value; render(); }
        }, opt.label)
      )),
    ]),
    el('div', { class: 'field' }, [
      el('label', {}, 'Batsman out'),
      el('div', { class: 'option-list' }, [
        el('div', {
          class: 'option-row' + (d.batsmanOut === inn.strikerName ? ' selected' : ''),
          onclick: () => { d.batsmanOut = inn.strikerName; render(); }
        }, `${inn.strikerName} (striker)`),
        d.dismissalType === 'run_out' ? el('div', {
          class: 'option-row' + (d.batsmanOut === inn.nonStrikerName ? ' selected' : ''),
          onclick: () => { d.batsmanOut = inn.nonStrikerName; render(); }
        }, `${inn.nonStrikerName} (non-striker)`) : null,
      ]),
    ]),
    d.willEndInnings
      ? el('div', { style: 'color:var(--text-dim); font-size:13px; margin-bottom:12px;' }, 'Innings will end after this wicket.')
      : (d.availableNew.length > 0 ? el('div', { class: 'field' }, [
          el('label', {}, 'New batsman'),
          el('div', { class: 'option-list' }, d.availableNew.map(name =>
            el('div', {
              class: 'option-row' + (d.newBatsman === name ? ' selected' : ''),
              onclick: () => { d.newBatsman = name; render(); }
            }, name)
          )),
        ]) : el('div', { style: 'color:var(--text-dim); font-size:13px; margin-bottom:12px;' }, 'No more batsmen — innings will end.')),
    d.showBowlerPicker ? el('div', { class: 'field' }, [
      el('label', {}, 'Next over — Bowler'),
      el('div', { style: 'font-size:11px; color:var(--text-dim); margin-bottom:6px;' }, 'This wicket ends the over. Pick the next bowler.'),
      el('div', { class: 'option-list' }, d.availableBowlers.map(name =>
        el('div', {
          class: 'option-row' + (d.newBowler === name ? ' selected' : ''),
          onclick: () => { d.newBowler = name; render(); }
        }, name)
      )),
    ]) : null,
    el('div', { class: 'modal-actions' }, [
      el('button', { class: 'btn-secondary', onclick: () => { State.modal = null; render(); } }, 'Cancel'),
      el('button', { class: 'btn-primary', onclick: State.modal.onConfirm }, 'Confirm'),
    ]),
  ]);
}

// ---------- Extras modal ----------
function openExtrasModal(match) {
  const enabledTypes = Object.entries(match.extrasConfig)
    .filter(([_, v]) => v)
    .map(([k]) => k);

  if (enabledTypes.length === 0) {
    toast('All extras are disabled in match settings');
    return;
  }

  State.modal = {
    type: 'extras',
    data: {
      extraType: enabledTypes[0],
      additionalRuns: 0,
    },
    onConfirm: () => {
      const d = State.modal.data;
      recordExtra(match, { type: d.extraType, additionalRuns: d.additionalRuns });
      State.modal = null;
    }
  };
  render();
}

function renderExtrasModal(match) {
  const d = State.modal.data;
  const labels = { wide: 'Wide', noBall: 'No-ball', bye: 'Bye', legBye: 'Leg-bye' };
  const enabled = Object.entries(match.extrasConfig).filter(([_, v]) => v).map(([k]) => k);

  const isWideOrNB = (d.extraType === 'wide' || d.extraType === 'noBall');
  const penalty = isWideOrNB ? 1 : 0;
  const total = penalty + d.additionalRuns;

  let explanation = '';
  if (d.extraType === 'wide') explanation = 'Ball NOT counted. +1 penalty + any runs run.';
  else if (d.extraType === 'noBall') explanation = 'Ball NOT counted. +1 penalty + runs off bat.';
  else if (d.extraType === 'bye') explanation = 'Ball counted. Runs added to extras (not batsman).';
  else if (d.extraType === 'legBye') explanation = 'Ball counted. Runs added to extras (not batsman).';

  return el('div', { class: 'modal' }, [
    el('h2', {}, 'Extras'),
    el('div', { class: 'field' }, [
      el('label', {}, 'Type'),
      el('div', { class: 'option-list' }, enabled.map(t =>
        el('div', {
          class: 'option-row' + (d.extraType === t ? ' selected' : ''),
          onclick: () => { d.extraType = t; render(); }
        }, labels[t])
      )),
      el('div', { style: 'font-size:12px; color:var(--text-dim); margin-top:6px;' }, explanation),
    ]),
    el('div', { class: 'field' }, [
      el('label', {}, d.extraType === 'noBall' ? 'Runs off bat' : 'Additional runs run'),
      el('div', { class: 'extras-runs-grid' }, [0, 1, 2, 3, 4, 6].map(r =>
        el('button', {
          class: 'run-btn small' + (d.additionalRuns === r ? ' selected' : ''),
          onclick: () => { d.additionalRuns = r; render(); }
        }, String(r))
      )),
    ]),
    el('div', { style: 'background:var(--surface-2); border:1px solid var(--border); border-radius:8px; padding:12px; margin-bottom:12px;' }, [
      el('div', { style: 'font-size:11px; color:var(--text-dim); text-transform:uppercase; margin-bottom:4px;' }, 'Total runs this ball'),
      el('div', { style: 'font-size:24px; font-weight:700;' }, `+${total}`),
    ]),
    el('div', { class: 'modal-actions' }, [
      el('button', { class: 'btn-secondary', onclick: () => { State.modal = null; render(); } }, 'Cancel'),
      el('button', { class: 'btn-primary', onclick: State.modal.onConfirm }, 'Confirm'),
    ]),
  ]);
}

// ---------- Change bowler modal ----------
function openChangeBowlerModal(match) {
  State.modal = { type: 'change_bowler' };
  render();
}

function renderChangeBowlerModal(match) {
  const inn = currentInnings(match);
  const teamPlayers = inn.bowlingTeam === match.teamA ? match.playersA : match.playersB;

  return el('div', { class: 'modal' }, [
    el('h2', {}, 'Change Bowler'),
    el('div', { style: 'font-size:13px; color:var(--text-dim); margin-bottom:10px;' }, 'You can only change bowler between overs.'),
    el('div', { class: 'option-list' }, teamPlayers.map(p => {
      const isCurrent = p === inn.currentBowlerName;
      const isPrev = p === inn.previousBowlerName && inn.balls === 0;
      return el('div', {
        class: 'option-row' + (isCurrent ? ' selected' : ''),
        onclick: () => {
          if (inn.balls > 0 && !isCurrent) { toast('Wait for end of over'); return; }
          if (isPrev) { toast('Cannot bowl consecutive overs'); return; }
          initBowler(inn, p);
          inn.currentBowlerName = p;
          Store.upsert(match);
          State.modal = null;
          render();
        }
      }, [
        el('span', {}, p),
        isCurrent ? el('span', { style: 'margin-left:auto; font-size:11px;' }, 'current') : null,
        isPrev ? el('span', { style: 'margin-left:auto; font-size:11px; color:var(--text-dim);' }, 'previous over') : null,
      ]);
    })),
    el('div', { class: 'modal-actions' }, [
      el('button', { class: 'btn-secondary', onclick: () => { State.modal = null; render(); } }, 'Close'),
    ]),
  ]);
}

// ---------- Edit Score modal ----------
function openEditModal(match) {
  const inn = currentInnings(match);
  State.modal = {
    type: 'edit',
    data: {
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      balls: inn.balls,
      striker: inn.strikerName,
      nonStriker: inn.nonStrikerName,
    }
  };
  render();
}

function renderEditModal(match) {
  const inn = currentInnings(match);
  const d = State.modal.data;
  const batters = Object.keys(inn.batsmen);

  return el('div', { class: 'modal' }, [
    el('h2', {}, 'Edit Score (Override)'),
    el('div', { style: 'font-size:12px; color:var(--text-dim); margin-bottom:12px;' }, 'Manual override. Use this only to fix mistakes that Undo cannot reach.'),
    el('div', { class: 'edit-grid' }, [
      el('div', { class: 'field' }, [
        el('label', {}, 'Total Runs'),
        el('input', { type: 'number', value: String(d.runs), oninput: (e) => d.runs = parseInt(e.target.value) || 0 }),
      ]),
      el('div', { class: 'field' }, [
        el('label', {}, 'Wickets'),
        el('input', { type: 'number', value: String(d.wickets), oninput: (e) => d.wickets = parseInt(e.target.value) || 0 }),
      ]),
      el('div', { class: 'field' }, [
        el('label', {}, 'Overs'),
        el('input', { type: 'number', value: String(d.overs), oninput: (e) => d.overs = parseInt(e.target.value) || 0 }),
      ]),
      el('div', { class: 'field' }, [
        el('label', {}, 'Balls in over'),
        el('input', { type: 'number', min: '0', max: '5', value: String(d.balls), oninput: (e) => d.balls = parseInt(e.target.value) || 0 }),
      ]),
    ]),
    batters.length > 0 ? el('div', { class: 'field' }, [
      el('label', {}, 'Striker'),
      el('div', { class: 'option-list' }, batters.filter(n => !inn.batsmen[n].out).map(n =>
        el('div', {
          class: 'option-row' + (d.striker === n ? ' selected' : ''),
          onclick: () => { d.striker = n; if (d.nonStriker === n) d.nonStriker = null; render(); }
        }, n)
      )),
    ]) : null,
    batters.length > 0 ? el('div', { class: 'field' }, [
      el('label', {}, 'Non-Striker'),
      el('div', { class: 'option-list' }, batters.filter(n => !inn.batsmen[n].out && n !== d.striker).map(n =>
        el('div', {
          class: 'option-row' + (d.nonStriker === n ? ' selected' : ''),
          onclick: () => { d.nonStriker = n; render(); }
        }, n)
      )),
    ]) : null,
    el('div', { class: 'modal-actions' }, [
      el('button', { class: 'btn-secondary', onclick: () => { State.modal = null; render(); } }, 'Cancel'),
      el('button', { class: 'btn-primary', onclick: () => applyEdit(match, d) }, 'Apply'),
    ]),
  ]);
}

// ---------- Summary view (Commentary / Overs / Scorecard tabs) ----------
const SummaryState = {
  tab: 'commentary',      // 'commentary' | 'overs' | 'scorecard'
  inningsIndex: null,     // null => current innings
};

function renderSummary() {
  const match = Store.get(State.currentMatchId);
  if (!match) { navigate('home'); return; }

  if (SummaryState.inningsIndex == null) {
    SummaryState.inningsIndex = match.currentInnings - 1;
  }
  const inn = match.innings[SummaryState.inningsIndex];

  app.appendChild(el('div', { class: 'header' }, [
    el('button', { class: 'back-btn', onclick: () => navigate(match.status === 'done' ? 'home' : 'scoring', match.id) }, '←'),
    el('h1', {}, match.status === 'done' ? 'Match Detail' : 'Live Match'),
    el('div', { style: 'width:30px;' }),
  ]));

  if (match.status === 'done') {
    app.appendChild(el('div', { class: 'innings-banner' }, matchResult(match)));
  } else if (match.currentInnings === 2 && match.target) {
    app.appendChild(el('div', { class: 'innings-banner' }, `Target: ${match.target}`));
  }

  // Mini scoreboard for current innings
  const mini = el('div', { class: 'mini-scoreboard' });
  mini.appendChild(el('div', { class: 'teams-row' }, `${inn.battingTeam}`));
  mini.appendChild(el('div', { class: 'score-mid' }, `${inn.runs}/${inn.wickets}`));
  mini.appendChild(el('div', { class: 'overs-small' }, `(${inn.overs}.${inn.balls} ov)`));
  app.appendChild(mini);

  // Innings tabs (if 2 innings exist)
  if (match.innings.length > 1) {
    const inningsTabs = el('div', { class: 'tabs innings-tabs' });
    match.innings.forEach((it, idx) => {
      inningsTabs.appendChild(el('button', {
        class: 'tab' + (SummaryState.inningsIndex === idx ? ' active' : ''),
        onclick: () => { SummaryState.inningsIndex = idx; render(); }
      }, `${it.battingTeam} ${it.runs}/${it.wickets}`));
    });
    app.appendChild(inningsTabs);
  }

  // Content tabs
  const tabs = el('div', { class: 'tabs' });
  [
    { key: 'commentary', label: 'Commentary' },
    { key: 'overs', label: 'Overs' },
    { key: 'scorecard', label: 'Scorecard' },
  ].forEach(t => {
    tabs.appendChild(el('button', {
      class: 'tab' + (SummaryState.tab === t.key ? ' active' : ''),
      onclick: () => { SummaryState.tab = t.key; render(); }
    }, t.label));
  });
  app.appendChild(tabs);

  if (SummaryState.tab === 'commentary') app.appendChild(renderCommentary(match, inn));
  else if (SummaryState.tab === 'overs') app.appendChild(renderOversTab(match, inn));
  else app.appendChild(renderScorecardTab(match, inn));

  app.appendChild(el('button', { class: 'btn-danger', style: 'width:100%; margin-top:14px;', onclick: () => confirmDelete(match) }, 'Delete This Match'));
}

function ballLabel(b) {
  if (b.type === 'wicket') return 'W';
  if (b.type === 'extra') {
    const map = { wide: 'Wd', noBall: 'Nb', bye: 'B', legBye: 'Lb' };
    return map[b.extraType] + (b.runs > 1 || (b.extraType !== 'wide' && b.extraType !== 'noBall' && b.runs > 0) ? b.runs : '');
  }
  return b.runs === 0 ? '•' : String(b.runs);
}

function ballPillClass(b) {
  if (b.type === 'wicket') return 'pill wicket';
  if (b.type === 'extra') return 'pill extra';
  if (b.runs === 4) return 'pill four';
  if (b.runs === 6) return 'pill six';
  if (b.runs === 0) return 'pill dot';
  return 'pill';
}

function ballCommentaryText(b) {
  if (b.type === 'wicket') {
    return `OUT! ${b.outName} ${b.howOut}.`;
  }
  if (b.type === 'extra') {
    const map = { wide: 'wide', noBall: 'no ball', bye: 'bye', legBye: 'leg bye' };
    const label = map[b.extraType];
    if (b.extraType === 'noBall' && b.additionalRuns > 0) {
      return `No ball — ${b.additionalRuns} run${b.additionalRuns !== 1 ? 's' : ''} off the bat. ${b.runs} run${b.runs !== 1 ? 's' : ''} total.`;
    }
    if (b.additionalRuns > 0) {
      return `${label} — ${b.additionalRuns} run${b.additionalRuns !== 1 ? 's' : ''} taken. ${b.runs} run${b.runs !== 1 ? 's' : ''} added.`;
    }
    return `${label}. ${b.runs} run${b.runs !== 1 ? 's' : ''} added.`;
  }
  if (b.runs === 0) return 'No run.';
  if (b.runs === 4) return 'FOUR! Boundary.';
  if (b.runs === 6) return 'SIX! Over the rope.';
  return `${b.runs} run${b.runs !== 1 ? 's' : ''}.`;
}

function renderCommentary(match, inn) {
  const wrap = el('div', { class: 'commentary' });

  // Build flat list: all completed overs (each as a group), plus current over (in progress, on top)
  const groups = [];

  if (inn.currentOverBalls.length > 0 || (!inn.completed && inn.balls === 0 && inn.overs < match.overs)) {
    groups.push({
      overNumber: inn.overs + 1,
      bowler: inn.currentBowlerName,
      runs: inn.currentOverBalls.reduce((s, b) => s + (b.runs || 0), 0),
      wickets: inn.currentOverBalls.filter(b => b.type === 'wicket').length,
      balls: inn.currentOverBalls,
      inProgress: true,
    });
  }

  // Completed overs newest first
  for (let i = inn.overHistory.length - 1; i >= 0; i--) {
    groups.push(inn.overHistory[i]);
  }

  if (groups.length === 0 || groups.every(g => g.balls.length === 0)) {
    wrap.appendChild(el('div', { class: 'empty-state', style: 'padding:30px 10px;' }, [
      el('div', { class: 'icon' }, '📝'),
      el('div', {}, 'No balls bowled yet'),
    ]));
    return wrap;
  }

  groups.forEach(g => {
    if (!g.balls || g.balls.length === 0) return;
    // Over divider
    const divider = el('div', { class: 'over-divider' }, [
      el('div', { class: 'over-divider-label' }, `Over ${g.overNumber}${g.inProgress ? ' • LIVE' : ''}`),
      el('div', { class: 'over-divider-meta' },
        `${g.bowler || '—'} • ${g.runs} run${g.runs !== 1 ? 's' : ''}${g.wickets > 0 ? `, ${g.wickets} wkt` : ''}`
      ),
    ]);
    wrap.appendChild(divider);

    // Balls in reverse order within the over (most recent first)
    for (let i = g.balls.length - 1; i >= 0; i--) {
      const b = g.balls[i];
      const row = el('div', { class: 'commentary-row' }, [
        el('div', { class: ballPillClass(b) }, ballLabel(b)),
        el('div', { class: 'commentary-body' }, [
          el('div', { class: 'commentary-header' }, [
            el('span', { class: 'ball-num' }, `${b.over}.${b.ballInOver}`),
            el('span', { class: 'ball-meta' }, `${b.bowler || '—'} to ${b.striker || '—'}`),
            el('span', { class: 'ball-score' }, b.scoreAfter || ''),
          ]),
          el('div', { class: 'commentary-text' }, ballCommentaryText(b)),
        ]),
      ]);
      wrap.appendChild(row);
    }
  });

  return wrap;
}

function renderOversTab(match, inn) {
  const wrap = el('div', { class: 'overs-list' });

  const overs = [...inn.overHistory];
  if (inn.currentOverBalls.length > 0) {
    overs.push({
      overNumber: inn.overs + 1,
      bowler: inn.currentBowlerName,
      runs: inn.currentOverBalls.reduce((s, b) => s + (b.runs || 0), 0),
      wickets: inn.currentOverBalls.filter(b => b.type === 'wicket').length,
      balls: inn.currentOverBalls,
      inProgress: true,
    });
  }

  if (overs.length === 0) {
    wrap.appendChild(el('div', { class: 'empty-state', style: 'padding:30px 10px;' }, [
      el('div', { class: 'icon' }, '🎯'),
      el('div', {}, 'No overs bowled yet'),
    ]));
    return wrap;
  }

  // Newest first
  for (let i = overs.length - 1; i >= 0; i--) {
    const o = overs[i];
    const card = el('div', { class: 'over-card' });
    card.appendChild(el('div', { class: 'over-card-head' }, [
      el('div', {}, [
        el('div', { class: 'over-card-num' }, `Over ${o.overNumber}${o.inProgress ? ' (live)' : ''}`),
        el('div', { class: 'over-card-bowler' }, o.bowler || '—'),
      ]),
      el('div', { class: 'over-card-totals' }, [
        el('div', { class: 'over-card-runs' }, `${o.runs} run${o.runs !== 1 ? 's' : ''}`),
        o.wickets > 0 ? el('div', { class: 'over-card-wkts' }, `${o.wickets} wkt`) : null,
      ]),
    ]));

    const ballsStrip = el('div', { class: 'balls' });
    o.balls.forEach(b => {
      const node = el('div', { class: 'ball ' + (
        b.type === 'wicket' ? 'wicket' :
        b.type === 'extra' ? 'extra' :
        b.runs === 4 ? 'four' :
        b.runs === 6 ? 'six' :
        b.runs === 0 ? 'dot' : ''
      ) });
      if (b.type === 'extra') {
        const labels = { wide: 'Wd', noBall: 'Nb', bye: 'B', legBye: 'Lb' };
        node.appendChild(el('span', { class: 'extra-label' }, labels[b.extraType]));
        if (b.runs > (b.extraType === 'wide' || b.extraType === 'noBall' ? 1 : 0)) {
          node.appendChild(el('span', { class: 'extra-runs' }, String(b.runs)));
        }
      } else if (b.type === 'wicket') {
        node.textContent = 'W';
      } else {
        node.textContent = b.runs === 0 ? '•' : String(b.runs);
      }
      ballsStrip.appendChild(node);
    });
    card.appendChild(ballsStrip);

    wrap.appendChild(card);
  }

  return wrap;
}

function renderScorecardTab(match, inn) {
  const card = el('div', { class: 'card full-scorecard' });
  card.appendChild(el('div', { style: 'display:flex; justify-content:space-between; align-items:baseline; margin-bottom:8px;' }, [
    el('div', { style: 'font-weight:700; font-size:15px;' }, `${inn.battingTeam}`),
    el('div', { style: 'font-size:14px;' }, `${inn.runs}/${inn.wickets} (${inn.overs}.${inn.balls})`),
  ]));

  // Batting
  card.appendChild(el('h4', {}, 'Batting'));
  const batTable = el('table');
  batTable.appendChild(el('thead', {}, el('tr', {}, [
    el('th', {}, 'Batsman'),
    el('th', { class: 'num' }, 'R'),
    el('th', { class: 'num' }, 'B'),
    el('th', { class: 'num' }, '4s'),
    el('th', { class: 'num' }, '6s'),
    el('th', { class: 'num' }, 'SR'),
  ])));
  const batBody = el('tbody');
  const teamPlayers = inn.battingTeam === match.teamA ? match.playersA : match.playersB;
  teamPlayers.forEach(p => {
    const b = inn.batsmen[p];
    if (!b) {
      batBody.appendChild(el('tr', {}, [
        el('td', {}, [el('span', {}, p), el('div', { class: 'out-info' }, 'did not bat')]),
        el('td', { class: 'num' }, '-'),
        el('td', { class: 'num' }, '-'),
        el('td', { class: 'num' }, '-'),
        el('td', { class: 'num' }, '-'),
        el('td', { class: 'num' }, '-'),
      ]));
    } else {
      const status = b.out ? b.howOut : 'not out';
      batBody.appendChild(el('tr', {}, [
        el('td', {}, [el('span', {}, p), el('div', { class: 'out-info' }, status)]),
        el('td', { class: 'num' }, String(b.runs)),
        el('td', { class: 'num' }, String(b.balls)),
        el('td', { class: 'num' }, String(b.fours)),
        el('td', { class: 'num' }, String(b.sixes)),
        el('td', { class: 'num' }, strikeRate(b)),
      ]));
    }
  });
  batTable.appendChild(batBody);
  card.appendChild(batTable);

  const ex = inn.extras;
  const totalEx = totalExtras(inn);
  card.appendChild(el('div', { style: 'margin-top:8px; font-size:13px; color:var(--text-dim);' },
    `Extras: ${totalEx} (wd ${ex.wide}, nb ${ex.noBall}, b ${ex.bye}, lb ${ex.legBye})`
  ));

  card.appendChild(el('h4', {}, 'Bowling'));
  const bowlTable = el('table');
  bowlTable.appendChild(el('thead', {}, el('tr', {}, [
    el('th', {}, 'Bowler'),
    el('th', { class: 'num' }, 'O'),
    el('th', { class: 'num' }, 'R'),
    el('th', { class: 'num' }, 'W'),
    el('th', { class: 'num' }, 'Econ'),
  ])));
  const bowlBody = el('tbody');
  Object.entries(inn.bowlers).forEach(([name, b]) => {
    const o = Math.floor(b.balls / 6) + '.' + (b.balls % 6);
    bowlBody.appendChild(el('tr', {}, [
      el('td', {}, name),
      el('td', { class: 'num' }, o),
      el('td', { class: 'num' }, String(b.runs)),
      el('td', { class: 'num' }, String(b.wickets)),
      el('td', { class: 'num' }, economy(b)),
    ]));
  });
  bowlTable.appendChild(bowlBody);
  card.appendChild(bowlTable);

  if (inn.fallOfWickets.length > 0) {
    card.appendChild(el('h4', {}, 'Fall of Wickets'));
    card.appendChild(el('div', { style: 'font-size:13px; color:var(--text-dim);' },
      inn.fallOfWickets.map((f, idx) => `${f.atScore}/${idx + 1} (${f.name}, ${f.atOver})`).join('  •  ')
    ));
  }

  return card;
}

// ---------- Modal renderer ----------
function renderModal() {
  const m = State.modal;
  const backdrop = el('div', { class: 'modal-backdrop', onclick: (e) => { if (e.target.classList.contains('modal-backdrop')) { State.modal = null; render(); } } });

  let inner;
  if (m.type === 'confirm') {
    inner = el('div', { class: 'modal' }, [
      el('h2', {}, m.title),
      el('div', { style: 'font-size:14px; color:var(--text-dim);' }, m.body),
      el('div', { class: 'modal-actions' }, [
        el('button', { class: 'btn-secondary', onclick: () => { State.modal = null; render(); } }, 'Cancel'),
        el('button', { class: 'btn-danger', onclick: m.onConfirm }, m.confirmText || 'Confirm'),
      ]),
    ]);
  } else if (m.type === 'wicket') inner = renderWicketModal(Store.get(State.currentMatchId));
  else if (m.type === 'extras') inner = renderExtrasModal(Store.get(State.currentMatchId));
  else if (m.type === 'change_bowler') inner = renderChangeBowlerModal(Store.get(State.currentMatchId));
  else if (m.type === 'edit') inner = renderEditModal(Store.get(State.currentMatchId));

  backdrop.appendChild(inner);
  app.appendChild(backdrop);
}

// ---------- Toast ----------
let toastTimeout;
function toast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = el('div', { class: 'toast' }, msg);
  document.body.appendChild(t);
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => t.remove(), 2200);
}

// ---------- Boot ----------
render();
