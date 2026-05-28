import { useState } from 'react';
import Modal, { ModalActions } from '../components/Modal.jsx';
import OptionList from '../components/OptionList.jsx';
import { currentInnings } from '../utils/cricket.js';

export default function EditScoreModal({ match, onClose, onApply }) {
  const inn = currentInnings(match);
  const [form, setForm] = useState({
    runs: inn.runs,
    wickets: inn.wickets,
    overs: inn.overs,
    balls: inn.balls,
    striker: inn.strikerName,
    nonStriker: inn.nonStrikerName,
  });

  const batters = Object.keys(inn.batsmen);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  return (
    <Modal onClose={onClose}>
      <h2>Edit Score (Override)</h2>
      <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 12 }}>
        Manual override. Use this only to fix mistakes that Undo cannot reach.
      </div>
      <div className="edit-grid">
        <div className="field">
          <label>Total Runs</label>
          <input
            type="number"
            value={form.runs}
            onChange={(e) => update({ runs: parseInt(e.target.value) || 0 })}
          />
        </div>
        <div className="field">
          <label>Wickets</label>
          <input
            type="number"
            value={form.wickets}
            onChange={(e) => update({ wickets: parseInt(e.target.value) || 0 })}
          />
        </div>
        <div className="field">
          <label>Overs</label>
          <input
            type="number"
            value={form.overs}
            onChange={(e) => update({ overs: parseInt(e.target.value) || 0 })}
          />
        </div>
        <div className="field">
          <label>Balls in over</label>
          <input
            type="number"
            min="0"
            max="5"
            value={form.balls}
            onChange={(e) => update({ balls: parseInt(e.target.value) || 0 })}
          />
        </div>
      </div>

      {batters.length > 0 && (
        <div className="field">
          <label>Striker</label>
          <OptionList
            options={batters
              .filter((n) => !inn.batsmen[n].out)
              .map((n) => ({ key: n, label: n }))}
            value={form.striker}
            onChange={(n) => update({ striker: n, nonStriker: form.nonStriker === n ? null : form.nonStriker })}
          />
        </div>
      )}

      {batters.length > 0 && (
        <div className="field">
          <label>Non-Striker</label>
          <OptionList
            options={batters
              .filter((n) => !inn.batsmen[n].out && n !== form.striker)
              .map((n) => ({ key: n, label: n }))}
            value={form.nonStriker}
            onChange={(n) => update({ nonStriker: n })}
          />
        </div>
      )}

      <ModalActions>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={() => onApply(form)}>Apply</button>
      </ModalActions>
    </Modal>
  );
}
