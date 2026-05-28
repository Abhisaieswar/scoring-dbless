// Dependency-free PDF export — builds a clean HTML document in a new tab
// and triggers the browser's print dialog. User picks "Save as PDF".
//
// Single combined report:
//   - exportMatchReport(match) — match header, per-innings scorecard,
//     then per-innings ball-by-ball commentary.

import {
  battingPlayers,
  strikeRate,
  economy,
  oversFormat,
  totalExtras,
  matchResult,
} from './cricket.js';
import { EXTRA_SHORT, ballLabel, ballCommentaryText } from './ballHelpers.js';

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const PRINT_CSS = `
  * { box-sizing: border-box; }
  html, body {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    color-adjust: exact;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #111;
    margin: 24px;
    font-size: 12px;
    line-height: 1.4;
  }
  h1 { font-size: 20px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 18px 0 6px; padding-bottom: 4px; border-bottom: 1px solid #ccc; }
  h3 { font-size: 13px; margin: 12px 0 4px; color: #444; text-transform: uppercase; letter-spacing: 0.05em; }
  .sub { color: #555; font-size: 11px; margin-bottom: 14px; }
  .innings { page-break-inside: avoid; margin-bottom: 22px; }
  .innings-head {
    display: flex; justify-content: space-between; align-items: baseline;
    margin-bottom: 6px;
  }
  .innings-head .team { font-weight: 700; font-size: 14px; }
  .innings-head .score { font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th, td { padding: 5px 6px; border-bottom: 1px solid #e2e2e2; text-align: left; font-size: 11px; }
  th { background: #f3f3f3; font-weight: 700; }
  td.num, th.num { text-align: right; }
  .out-info { color: #777; font-size: 10px; }
  .extras-line, .yet-line, .fow-line { font-size: 11px; color: #555; margin-top: 6px; }
  .over-block { page-break-inside: avoid; margin-bottom: 14px; border: 1px solid #e2e2e2; border-radius: 4px; padding: 8px 10px; }
  .over-block .over-head {
    display: flex; justify-content: space-between; align-items: baseline;
    margin-bottom: 6px; font-size: 12px;
  }
  .over-block .over-head .num { font-weight: 700; }
  .over-block .over-head .bowler { color: #666; }
  .over-block .over-head .runs { font-weight: 700; }
  .ball-row { display: flex; gap: 8px; padding: 3px 0; border-top: 1px solid #f3f3f3; font-size: 11px; }
  .ball-row:first-of-type { border-top: none; }
  .ball-row .b-num { width: 36px; color: #777; }
  .ball-row .b-pill {
    display: inline-block; min-width: 22px; padding: 0 5px; border-radius: 999px;
    text-align: center; font-weight: 700; font-size: 10px; line-height: 16px; color: #fff; background: #888;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .b-pill.dot { background: #ddd !important; color: #555 !important; }
  .b-pill.four { background: #14a373 !important; color: #fff !important; }
  .b-pill.six { background: #f5b700 !important; color: #000 !important; }
  .b-pill.wicket { background: #d64545 !important; color: #fff !important; }
  .b-pill.extra { background: #5a4cad !important; color: #fff !important; }
  th { background: #f3f3f3 !important; }
  .ball-row .b-text { flex: 1; }
  .ball-row .b-meta { color: #666; font-size: 10px; }
  .footer { margin-top: 18px; font-size: 10px; color: #888; text-align: center; }
  @media print {
    body { margin: 12mm; }
    @page { margin: 12mm; }
  }
`;

const ballPillCls = (b) => {
  if (b.type === 'wicket') return 'wicket';
  if (b.type === 'extra') return 'extra';
  if (b.runs === 4) return 'four';
  if (b.runs === 6) return 'six';
  if (b.runs === 0) return 'dot';
  return '';
};

const battingTableHtml = (match, inn) => {
  const players = battingPlayers(match, inn);
  const batted = players.filter((p) => inn.batsmen[p]);
  const rows = batted.map((p) => {
    const b = inn.batsmen[p];
    const status = b.out ? b.howOut : 'not out';
    return `
      <tr>
        <td>${escapeHtml(p)}<div class="out-info">${escapeHtml(status)}</div></td>
        <td class="num">${b.runs}</td>
        <td class="num">${b.balls}</td>
        <td class="num">${b.fours}</td>
        <td class="num">${b.sixes}</td>
        <td class="num">${strikeRate(b)}</td>
      </tr>`;
  }).join('');
  return `
    <table>
      <thead><tr>
        <th>Batsman</th><th class="num">R</th><th class="num">B</th>
        <th class="num">4s</th><th class="num">6s</th><th class="num">SR</th>
      </tr></thead>
      <tbody>${rows || '<tr><td colspan="6" style="color:#999">No batters yet</td></tr>'}</tbody>
    </table>`;
};

const yetToBatHtml = (match, inn) => {
  const players = battingPlayers(match, inn);
  const yet = players.filter((p) => !inn.batsmen[p]);
  if (yet.length === 0) return '';
  const label = inn.completed ? 'Did not bat' : 'Yet to bat';
  return `<div class="yet-line"><strong>${label}:</strong> ${escapeHtml(yet.join(', '))}</div>`;
};

const bowlingTableHtml = (inn) => {
  const rows = Object.entries(inn.bowlers).map(([name, b]) => `
    <tr>
      <td>${escapeHtml(name)}</td>
      <td class="num">${oversFormat(b.balls)}</td>
      <td class="num">${b.runs}</td>
      <td class="num">${b.wickets}</td>
      <td class="num">${economy(b)}</td>
    </tr>`).join('');
  return `
    <table>
      <thead><tr>
        <th>Bowler</th><th class="num">O</th><th class="num">R</th>
        <th class="num">W</th><th class="num">Econ</th>
      </tr></thead>
      <tbody>${rows || '<tr><td colspan="5" style="color:#999">No bowlers yet</td></tr>'}</tbody>
    </table>`;
};

const fallOfWicketsHtml = (inn) => {
  if (!inn.fallOfWickets.length) return '';
  const items = inn.fallOfWickets
    .map((f, i) => `${f.atScore}/${i + 1} (${escapeHtml(f.name)}, ${escapeHtml(f.atOver)})`)
    .join('  •  ');
  return `<div class="fow-line"><strong>Fall of wickets:</strong> ${items}</div>`;
};

const inningsScorecardHtml = (match, inn) => {
  const ex = inn.extras;
  return `
    <div class="innings">
      <div class="innings-head">
        <div class="team">${escapeHtml(inn.battingTeam)}</div>
        <div class="score">${inn.runs}/${inn.wickets} (${inn.overs}.${inn.balls} ov)</div>
      </div>
      <h3>Batting</h3>
      ${battingTableHtml(match, inn)}
      ${yetToBatHtml(match, inn)}
      <div class="extras-line">
        <strong>Extras:</strong> ${totalExtras(inn)}
        (wd ${ex.wide}, nb ${ex.noBall}, b ${ex.bye}, lb ${ex.legBye})
      </div>
      <h3>Bowling</h3>
      ${bowlingTableHtml(inn)}
      ${fallOfWicketsHtml(inn)}
    </div>`;
};

const matchHeaderHtml = (match) => {
  const result = matchResult(match);
  const subParts = [
    `${match.overs}-over match`,
    match.status === 'done' ? result : 'In progress',
  ].filter(Boolean);
  return `
    <h1>${escapeHtml(match.teamA)} vs ${escapeHtml(match.teamB)}</h1>
    <div class="sub">${escapeHtml(subParts.join(' • '))}</div>`;
};

const openPrintWindow = (title, bodyHtml) => {
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>${PRINT_CSS}</style>
</head>
<body>
${bodyHtml}
<div class="footer">Generated ${new Date().toLocaleString()}</div>
<script>
  window.addEventListener('load', () => {
    setTimeout(() => { window.focus(); window.print(); }, 100);
  });
</script>
</body></html>`;

  const win = window.open('', '_blank');
  if (!win) {
    alert('Popup blocked. Allow popups for this site to download the PDF.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
};

const commentarySectionHtml = (match) => `
  <h2>Ball-by-Ball Commentary</h2>
  ${match.innings.map((inn) => `
    <div class="innings">
      <div class="innings-head">
        <div class="team">${escapeHtml(inn.battingTeam)}</div>
        <div class="score">${inn.runs}/${inn.wickets} (${inn.overs}.${inn.balls} ov)</div>
      </div>
      ${inningsCommentaryHtml(inn)}
    </div>
  `).join('')}
`;

export const exportMatchReport = (match) => {
  if (!match) return;
  const body = `
    ${matchHeaderHtml(match)}
    <h2>Scorecard</h2>
    ${match.innings.map((inn) => inningsScorecardHtml(match, inn)).join('')}
    ${commentarySectionHtml(match)}
  `;
  openPrintWindow(`${match.teamA} vs ${match.teamB} — Match Report`, body);
};

const overBlockHtml = (group) => {
  const headRuns = `${group.runs} run${group.runs !== 1 ? 's' : ''}` +
    (group.wickets > 0 ? `, ${group.wickets} wkt` : '');
  const ballRows = group.balls.map((b) => {
    const cls = ballPillCls(b);
    const num = b.over != null ? `${b.over}.${b.ballInOver}` : '';
    const meta = `${escapeHtml(b.bowler || '—')} to ${escapeHtml(b.striker || '—')}`;
    return `
      <div class="ball-row">
        <div class="b-num">${escapeHtml(num)}</div>
        <div><span class="b-pill ${cls}">${escapeHtml(ballLabel(b))}</span></div>
        <div class="b-text">
          <div>${escapeHtml(ballCommentaryText(b))}</div>
          <div class="b-meta">${meta}${b.scoreAfter ? ` &nbsp;·&nbsp; ${escapeHtml(b.scoreAfter)}` : ''}</div>
        </div>
      </div>`;
  }).join('');
  return `
    <div class="over-block">
      <div class="over-head">
        <span class="num">Over ${group.overNumber}${group.inProgress ? ' (live)' : ''}</span>
        <span class="bowler">${escapeHtml(group.bowler || '—')}</span>
        <span class="runs">${headRuns}</span>
      </div>
      ${ballRows}
    </div>`;
};

const inningsCommentaryHtml = (inn) => {
  const groups = [...inn.overHistory];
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
  if (groups.length === 0) {
    return `<div class="sub">No balls bowled.</div>`;
  }
  // Chronological order in PDFs (over 1 → over N, first ball → last ball).
  return groups.map(overBlockHtml).join('');
};

