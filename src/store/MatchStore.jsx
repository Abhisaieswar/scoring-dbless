import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { loadMatches, saveMatches, clearAllMatches, loadUndoStacks, saveUndoStacks, loadRoster, saveRoster } from './storage.js';
import * as A from './matchActions.js';
import { useToast } from '../components/Toast.jsx';

const MatchStoreContext = createContext(null);

const UNDO_LIMIT = 30;

const normalizePlayerName = (name) => String(name || '').trim();

const playerExists = (roster, name) => {
  const lower = name.toLowerCase();
  return roster.some((p) => p.name.toLowerCase() === lower);
};

const newPlayerId = () =>
  'p_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36);

export function MatchStoreProvider({ children }) {
  const [matches, setMatches] = useState(() => loadMatches());
  const [roster, setRoster] = useState(() => loadRoster());
  const toast = useToast();
  // matchId -> [previous match snapshots]. Mirrored to localStorage so undo
  // history survives a page refresh.
  const undoStacksRef = useRef(loadUndoStacks());
  // Bump to force consumers of undoSize to re-read after a push/pop.
  const [, setUndoVersion] = useState(0);

  useEffect(() => {
    saveMatches(matches);
  }, [matches]);

  useEffect(() => {
    saveRoster(roster);
  }, [roster]);

  // Drop persisted undo stacks for matches that no longer exist (e.g. deleted in a previous session).
  useEffect(() => {
    const ids = new Set(matches.map((m) => m.id));
    let dirty = false;
    for (const id of Object.keys(undoStacksRef.current)) {
      if (!ids.has(id)) {
        delete undoStacksRef.current[id];
        dirty = true;
      }
    }
    if (dirty) saveUndoStacks(undoStacksRef.current);
    // Only on initial mount; subsequent deletions are handled in deleteMatch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistUndo = () => {
    saveUndoStacks(undoStacksRef.current);
    setUndoVersion((v) => v + 1);
  };

  const replaceMatch = useCallback((id, nextMatch) => {
    setMatches((prev) => prev.map((m) => (m.id === id ? nextMatch : m)));
  }, []);

  const pushUndo = (matchId, snapshot) => {
    const stack = undoStacksRef.current[matchId] || [];
    const next = [...stack, snapshot];
    if (next.length > UNDO_LIMIT) next.shift();
    undoStacksRef.current[matchId] = next;
    persistUndo();
  };

  const popUndo = (matchId) => {
    const stack = undoStacksRef.current[matchId] || [];
    if (stack.length === 0) return null;
    const popped = stack[stack.length - 1];
    undoStacksRef.current[matchId] = stack.slice(0, -1);
    persistUndo();
    return popped;
  };

  const undoSize = (matchId) => (undoStacksRef.current[matchId] || []).length;

  // Wrap an action: snapshot first, then apply; restore + toast on error.
  const applyAction = useCallback(
    (matchId, actionFn) => {
      const before = matches.find((m) => m.id === matchId);
      if (!before) return;
      const result = actionFn(before);
      if (result.error) {
        toast(result.error);
        return;
      }
      pushUndo(matchId, before);
      replaceMatch(matchId, result.match);
    },
    [matches, replaceMatch, toast],
  );

  // Setup-style actions that should NOT push undo (initial batsman/bowler picks).
  const applyPassive = useCallback(
    (matchId, actionFn) => {
      const before = matches.find((m) => m.id === matchId);
      if (!before) return;
      const result = actionFn(before);
      if (result.error) {
        toast(result.error);
        return;
      }
      replaceMatch(matchId, result.match);
    },
    [matches, replaceMatch, toast],
  );

  const actions = useMemo(
    () => ({
      createMatch: (config) => {
        const m = A.createMatch(config);
        setMatches((prev) => [...prev, m]);
        return m;
      },
      deleteMatch: (id) => {
        setMatches((prev) => prev.filter((m) => m.id !== id));
        delete undoStacksRef.current[id];
        persistUndo();
      },
      clearAll: () => {
        setMatches([]);
        undoStacksRef.current = {};
        clearAllMatches();
        setUndoVersion((v) => v + 1);
      },
      addPlayer: (name) => {
        const trimmed = normalizePlayerName(name);
        if (!trimmed) return null;
        let existing = null;
        setRoster((prev) => {
          existing = prev.find((p) => p.name.toLowerCase() === trimmed.toLowerCase()) || null;
          if (existing) return prev;
          return [...prev, { id: newPlayerId(), name: trimmed }];
        });
        return existing;
      },
      renamePlayer: (id, newName) => {
        const trimmed = normalizePlayerName(newName);
        if (!trimmed) return;
        setRoster((prev) => {
          const dup = prev.find(
            (p) => p.id !== id && p.name.toLowerCase() === trimmed.toLowerCase(),
          );
          if (dup) {
            toast('Another player already has that name');
            return prev;
          }
          return prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p));
        });
      },
      removePlayer: (id) => {
        setRoster((prev) => prev.filter((p) => p.id !== id));
      },
      ensurePlayers: (names) => {
        setRoster((prev) => {
          let next = prev;
          for (const raw of names) {
            const trimmed = normalizePlayerName(raw);
            if (!trimmed) continue;
            if (playerExists(next, trimmed)) continue;
            next = [...next, { id: newPlayerId(), name: trimmed }];
          }
          return next;
        });
      },
      addRun: (matchId, runs) =>
        applyAction(matchId, (m) => A.addRun(m, runs)),
      recordExtra: (matchId, payload) =>
        applyAction(matchId, (m) => A.recordExtra(m, payload)),
      recordWicket: (matchId, payload) =>
        applyAction(matchId, (m) => A.recordWicket(m, payload)),
      swapBatsmen: (matchId) =>
        applyAction(matchId, (m) => A.swapBatsmen(m)),
      swapBattingSide: (matchId) =>
        applyAction(matchId, (m) => A.swapBattingSide(m)),
      changeBatter: (matchId, payload) =>
        applyAction(matchId, (m) => A.changeBatter(m, payload)),
      retireBatsman: (matchId, payload) =>
        applyAction(matchId, (m) => A.retireBatsman(m, payload)),
      applyEdit: (matchId, edits) =>
        applyAction(matchId, (m) => A.applyEdit(m, edits)),
      setStriker: (matchId, name) =>
        applyPassive(matchId, (m) => A.setStriker(m, name)),
      setNonStriker: (matchId, name) =>
        applyPassive(matchId, (m) => A.setNonStriker(m, name)),
      setBowler: (matchId, name) =>
        applyPassive(matchId, (m) => A.setBowler(m, name)),
      startInnings: (matchId, payload) =>
        applyPassive(matchId, (m) => A.startInnings(m, payload)),
      undo: (matchId) => {
        const prev = popUndo(matchId);
        if (!prev) {
          toast('Nothing to undo');
          return;
        }
        replaceMatch(matchId, prev);
      },
      undoSize,
    }),
    [applyAction, applyPassive, replaceMatch, toast],
  );

  const value = useMemo(
    () => ({ matches, roster, actions }),
    [matches, roster, actions],
  );

  return (
    <MatchStoreContext.Provider value={value}>
      {children}
    </MatchStoreContext.Provider>
  );
}

export const useMatchStore = () => {
  const ctx = useContext(MatchStoreContext);
  if (!ctx) throw new Error('useMatchStore must be used inside MatchStoreProvider');
  return ctx;
};

export const useMatch = (matchId) => {
  const { matches } = useMatchStore();
  return matches.find((m) => m.id === matchId) || null;
};

export const useRoster = () => useMatchStore().roster;
