import { createPortal } from 'react-dom';

export default function Modal({ children, onClose }) {
  const handleBackdrop = (e) => {
    if (e.target.classList.contains('modal-backdrop') && onClose) onClose();
  };
  return createPortal(
    <div className="modal-backdrop" onClick={handleBackdrop}>
      <div className="modal">{children}</div>
    </div>,
    document.body,
  );
}

export function ModalActions({ children }) {
  return <div className="modal-actions">{children}</div>;
}
