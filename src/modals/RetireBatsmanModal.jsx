import { useMemo, useState } from 'react';
import Modal, { ModalActions } from '../components/Modal.jsx';
import OptionList from '../components/OptionList.jsx';
import { currentInnings, battingPlayers } from '../utils/cricket.js';

// Retire one of the batting players. They can be brought back later by
// picking them in any future new-batsman picker.
export default function RetireBatsmanModal({ match, onClose, onConfirm }) {
  const inn = currentInnings(match);

  const currentBatsmen = useMemo(() => {
    const list = [];
    if (inn.strikerName) list.push({ key: inn.strikerName, label: `${inn.strikerName} (striker)` });
    if (inn.nonStrikerName) list.push({ key: inn.nonStrikerName, label: `${inn.nonStrikerName} (non-striker)` });
    return list;
  }, [inn.strikerName, inn.nonStrikerName]);

  const [batsman, setBatsman] = useState(currentBatsmen[0]?.key ?? null);
  const [newBatsman, setNewBatsman] = useState(null);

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

  const canConfirm = batsman && newBatsman;

  return (
    <Modal onClose={onClose}>
      <h2>Retire Batsman</h2>
      <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 12 }}>
        Retired batsmen do <b>not</b> count as a wicket and can be brought back
        later by selecting them in any new-batsman picker.
      </div>

      <div className="field">
        <label>Who is retiring</label>
        <OptionList options={currentBatsmen} value={batsman} onChange={setBatsman} />
      </div>

      <div className="field">
        <label>Replacement batsman</label>
        {replacements.length === 0 ? (
          <div style={{ color: 'var(--text-dim)', fontSize: 13 }}>
            No replacement available.
          </div>
        ) : (
          <OptionList options={replacements} value={newBatsman} onChange={setNewBatsman} />
        )}
      </div>

      <ModalActions>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button
          className={`btn-primary${!canConfirm ? ' disabled' : ''}`}
          disabled={!canConfirm}
          onClick={() => canConfirm && onConfirm({ batsman, newBatsman })}
        >
          Confirm
        </button>
      </ModalActions>
    </Modal>
  );
}
