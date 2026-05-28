// Visual + textual helpers for ball entries (commentary, overs strip).

export const EXTRA_SHORT = { wide: 'Wd', noBall: 'Nb', bye: 'B', legBye: 'Lb' };
export const EXTRA_LONG = { wide: 'wide', noBall: 'no ball', bye: 'bye', legBye: 'leg bye' };

export const ballPillClass = (b) => {
  if (b.type === 'wicket') return 'pill wicket';
  if (b.type === 'extra') return 'pill extra';
  if (b.runs === 4) return 'pill four';
  if (b.runs === 6) return 'pill six';
  if (b.runs === 0) return 'pill dot';
  return 'pill';
};

export const ballLabel = (b) => {
  if (b.type === 'wicket') return b.runs > 0 ? `W+${b.runs}` : 'W';
  if (b.type === 'extra') {
    const isWideOrNB = b.extraType === 'wide' || b.extraType === 'noBall';
    const showRuns = isWideOrNB ? b.runs > 1 : b.runs > 0;
    return EXTRA_SHORT[b.extraType] + (showRuns ? b.runs : '');
  }
  return b.runs === 0 ? '•' : String(b.runs);
};

export const ballCommentaryText = (b) => {
  if (b.type === 'wicket') return `OUT! ${b.outName} ${b.howOut}.`;
  if (b.type === 'extra') {
    const label = EXTRA_LONG[b.extraType];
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
};

export const ballChipClass = (b) => {
  if (b.type === 'wicket') return 'ball wicket';
  if (b.type === 'extra') return 'ball extra';
  if (b.runs === 4) return 'ball four';
  if (b.runs === 6) return 'ball six';
  if (b.runs === 0) return 'ball dot';
  return 'ball';
};
