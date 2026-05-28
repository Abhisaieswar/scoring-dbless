import Modal, { ModalActions } from '../components/Modal.jsx';

export default function ConfirmModal({ title, body, confirmText = 'Confirm', onConfirm, onCancel }) {
  return (
    <Modal onClose={onCancel}>
      <h2>{title}</h2>
      <div style={{ fontSize: 14, color: 'var(--text-dim)' }}>{body}</div>
      <ModalActions>
        <button className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button className="btn-danger" onClick={onConfirm}>{confirmText}</button>
      </ModalActions>
    </Modal>
  );
}
