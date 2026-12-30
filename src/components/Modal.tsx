import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  label: string;
  variant: 'catalog' | 'creature' | 'report' | 'confirm';
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ label, variant, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      aria-modal="true"
      data-ui-interactive="true"
      className={'ocean-modal modal-' + variant}
      onCancel={event => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={event => {
        if (event.key !== 'Tab' || event.defaultPrevented) return;
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          'button:enabled, input:enabled, a[href], select:enabled, textarea:enabled, [tabindex="0"]'
        )).filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0);
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
    >
      {children}
    </dialog>
  );
}

export function ModalClose({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="modal-close" aria-label="Kapat" onClick={onClose}>
      <X size={16} />
    </button>
  );
}
