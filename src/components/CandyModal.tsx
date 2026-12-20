import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface CandyModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  closeable?: boolean;
  overlay?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Accessible native <dialog> modal following Modern Web Guidance:
 * - Uses showModal() (no manual role="dialog" or aria-modal)
 * - Progressive-enhancement light dismiss for Safari where `closedby` is unsupported
 */
export const CandyModal: React.FC<CandyModalProps> = ({
  open,
  title,
  onClose,
  closeable = true,
  overlay,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      if (!closeable) {
        e.preventDefault();
      } else {
        onClose();
      }
    };

    const handleClose = () => {
      if (open && closeable) {
        onClose();
      }
    };

    // Light-dismiss fallback when clicking backdrop on Safari
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!closeable) return;
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!closeable) return;
      if (pressedOutside && isOutside(e)) {
        onClose();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [open, closeable, onClose]);

  return (
    <dialog
      ref={dialogRef}
      className="candy-dialog"
      aria-labelledby={titleId}
      {...({ closedby: closeable ? 'any' : 'none' } as Record<string, string>)}
    >
      {overlay}
      <div className="candy-dialog-inner">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <h1 id={titleId} style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
            {title}
          </h1>
          {closeable && (
            <button
              type="button"
              className="icon-pill-btn"
              onClick={onClose}
              aria-label="Închide fereastra"
              style={{ width: 38, height: 38, minWidth: 38, minHeight: 38 }}
            >
              <X size={20} aria-hidden="true" />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
};
