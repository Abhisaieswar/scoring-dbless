import { useMemo, useState } from 'react';
import Modal, { ModalActions } from '../components/Modal.jsx';
import OptionList from '../components/OptionList.jsx';
import { currentInnings, battingPlayers } from '../utils/cricket.js';

// Allows swapping a batsman who has NOT faced a ball yet.
export default function ChangeBatterModal({ match, onClose, onConfirm }) {
  const inn = currentInnings(match);

  // Which ends are eligible (the batsman there hasn't faced a ball)?
  const strikerEligible =
    inn.strikerName && (inn.batsmen[inn.strikerName]?.balls ?? 0) === 0;
  const nonStrikerEligible =
    inn.nonStrikerName && (inn.batsmen[inn.nonStrikerName]?.balls ?? 0) === 0;

  const eligibleEnds = useMemo(() => {
    const list = [];
    if (strikerEligible) list.push({ key: 'striker', label: `Striker — ${inn.strikerName}` });
    if (nonStrikerEligible) list.push({ key: 'nonStriker', label: `Non-Striker — ${inn.nonStrikerName}` });
    return list;
  }, [strikerEligible, nonStrikerEligible, inn.strikerName, inn.nonStrikerName]);

  const [which, setWhich] = useState(eligibleEnds[0]?.key ?? null);
  const [newName, setNewName] = useState(null);

  // Available replacements: any player not currently batting and not out
  // (retired players appear here too — they get un-retired on confirm).
  const replacements = useMemo(() => {
    const currentlyBatting = new Set([inn.strikerName, inn.nonStrikerName]);
    return battingPlayers(match, inn)
      .filter((p) => !currentlyBatting.has(p))
      .filter((p) => {
        const rec = inn.batsmen[p];
        if (!rec) return true;
        if (!rec.out) return false;
        return Boolean(rec.retired);
      })
      .map((p) => ({
        key: p,
        label: p,
        hint: inn.batsmen[p]?.retired ? 'retired — will return' : null,
      }));
  }, [match, inn]);

  if (eligibleEnds.length === 0) {
    return (
      <Modal onClose={onClose}>
        <h2>Change Batter</h2>
        <div style={{ color: 'var(--text-dim)', fontSize: 13, marginBottom: 12 }}>
          Both batsmen have already faced a ball. Use <b>Undo</b> or
          <b> Edit Score</b> if you need to reach further back.
        </div>
        <ModalActions>
          <button className="btn-secondary" onClick={onClose}>Close</button>
        </ModalActions>
      </Modal>
    );
  }

  const canConfirm = which && newName;

  return (
    <Modal onClose={onClose}>
      <h2>Change Batter</h2>
      <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 12 }}>
        Only batsmen who haven't faced a ball can be changed here.
      </div>

      <div className="field">
        <label>Which end</label>
        <OptionList options={eligibleEnds} value={which} onChange={setWhich} />
      </div>

      <div className="field">
        <label>Replace with</label>
        {replacements.length === 0 ? (
          <div style={{ color: 'var(--text-dim)', fontSize: 13 }}>
            No replacement batsmen available.
          </div>
        ) : (
          <OptionList options={replacements} value={newName} onChange={setNewName} />
        )}
      </div>

      <ModalActions>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button
          className={`btn-primary${!canConfirm ? ' disabled' : ''}`}
          disabled={!canConfirm}
          onClick={() => canConfirm && onConfirm({ which, newName })}
        >
          Confirm
        </button>
      </ModalActions>
    </Modal>
  );
}
