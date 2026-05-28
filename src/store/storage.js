// LocalStorage adapter. No React.

const STORAGE_KEY = 'cricket_scorer_matches_v1';
const UNDO_KEY = 'cricket_scorer_undo_v1';
const ROSTER_KEY = 'cricket_scorer_roster_v1';

export const loadMatches = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveMatches = (matches) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
};

export const clearAllMatches = () => {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(UNDO_KEY);
};

export const loadUndoStacks = () => {
  try {
    const raw = localStorage.getItem(UNDO_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveUndoStacks = (stacks) => {
  try {
    localStorage.setItem(UNDO_KEY, JSON.stringify(stacks));
  } catch {
    // Quota exceeded — silently drop. Undo is a nice-to-have.
  }
};

export const loadRoster = () => {
  try {
    const raw = localStorage.getItem(ROSTER_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveRoster = (roster) => {
  localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
};
