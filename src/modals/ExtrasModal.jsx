import { useMemo, useState } from 'react';
import Modal, { ModalActions } from '../components/Modal.jsx';
import OptionList from '../components/OptionList.jsx';

const LABELS = { wide: 'Wide', noBall: 'No-ball', bye: 'Bye', legBye: 'Leg-bye' };
const EXPLAIN = {
  wide: 'Ball NOT counted. +1 penalty + any runs run.',
  noBall: 'Ball NOT counted. +1 penalty + runs off bat.',
  bye: 'Ball counted. Runs added to extras (not batsman). Minimum 1.',
  legBye: 'Ball counted. Runs added to extras (not batsman). Minimum 1.',
};
const RUNS_LABEL = {
  wide: 'Additional runs run',
  noBall: 'Runs off bat',
  bye: 'Runs taken',
  legBye: 'Runs taken',
};

// Wides / no-balls: penalty already adds 1, so 0 additional runs is valid.
// Byes / leg-byes: no penalty, so at least 1 run must have been taken.
const RUNS_OPTIONS = {
  wide: [0, 1, 2, 3, 4, 6],
  noBall: [0, 1, 2, 3, 4, 6],
  bye: [1, 2, 3, 4, 6],
  legBye: [1, 2, 3, 4, 6],
};

const defaultRunsFor = (type) => RUNS_OPTIONS[type][0];

export default function ExtrasModal({ match, onClose, onConfirm }) {
  const enabled = useMemo(
    () => Object.entries(match.extrasConfig).filter(([, v]) => v).map(([k]) => k),
    [match.extrasConfig],
  );
  const [extraType, setExtraType] = useState(enabled[0]);
  const [additionalRuns, setAdditionalRuns] = useState(defaultRunsFor(enabled[0]));

  const isWideOrNB = extraType === 'wide' || extraType === 'noBall';
  const penalty = isWideOrNB ? 1 : 0;
  const total = penalty + additionalRuns;

  const onChangeType = (t) => {
    setExtraType(t);
    if (!RUNS_OPTIONS[t].includes(additionalRuns)) {
      setAdditionalRuns(defaultRunsFor(t));
    }
  };

  return (
    <Modal onClose={onClose}>
      <h2>Extras</h2>

      <div className="field">
        <label>Type</label>
        <OptionList
          options={enabled.map((t) => ({ key: t, label: LABELS[t] }))}
          value={extraType}
          onChange={onChangeType}
        />
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 6 }}>
          {EXPLAIN[extraType]}
        </div>
      </div>

      <div className="field">
        <label>{RUNS_LABEL[extraType]}</label>
        <div className="extras-runs-grid">
          {RUNS_OPTIONS[extraType].map((r) => (
            <button
              key={r}
              className={`run-btn small${additionalRuns === r ? ' selected' : ''}`}
              onClick={() => setAdditionalRuns(r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div style={{
        background: 'var(--surface-2)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: 12,
        marginBottom: 12,
      }}>
        <div style={{ fontSize: 11, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: 4 }}>
          Total runs this ball
        </div>
        <div style={{ fontSize: 24, fontWeight: 700 }}>+{total}</div>
      </div>

      <ModalActions>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={() => onConfirm({ type: extraType, additionalRuns })}>
          Confirm
        </button>
      </ModalActions>
    </Modal>
  );
}
