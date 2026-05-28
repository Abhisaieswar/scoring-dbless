import Modal, { ModalActions } from '../components/Modal.jsx';
import { currentInnings, bowlingPlayers } from '../utils/cricket.js';
import { useToast } from '../components/Toast.jsx';

export default function ChangeBowlerModal({ match, onClose, onPick }) {
  const inn = currentInnings(match);
  const players = bowlingPlayers(match, inn);
  const toast = useToast();

  const handleClick = (p) => {
    const isCurrent = p === inn.currentBowlerName;
    const isPrev = p === inn.previousBowlerName && inn.balls === 0;
    if (inn.balls > 0 && !isCurrent) {
      toast('Wait for end of over');
      return;
    }
    if (isPrev) {
      toast('Cannot bowl consecutive overs');
      return;
    }
    onPick(p);
  };

  return (
    <Modal onClose={onClose}>
      <h2>Change Bowler</h2>
      <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 10 }}>
        You can only change bowler between overs.
      </div>
      <div className="option-list">
        {players.map((p) => {
          const isCurrent = p === inn.currentBowlerName;
          const isPrev = p === inn.previousBowlerName && inn.balls === 0;
          return (
            <div
              key={p}
              className={`option-row${isCurrent ? ' selected' : ''}`}
              onClick={() => handleClick(p)}
            >
              <span>{p}</span>
              {isCurrent && (
                <span style={{ marginLeft: 'auto', fontSize: 11 }}>current</span>
              )}
              {isPrev && (
                <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-dim)' }}>
                  previous over
                </span>
              )}
            </div>
          );
        })}
      </div>
      <ModalActions>
        <button className="btn-secondary" onClick={onClose}>Close</button>
      </ModalActions>
    </Modal>
  );
}
