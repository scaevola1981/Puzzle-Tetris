import React from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { RemoteVersionInfo } from '../version';
import { CandyModal } from './CandyModal';

interface UpdateModalProps {
  open: boolean;
  info: RemoteVersionInfo | null;
  currentVersion: string;
  isNewUpdateAvailable: boolean;
  applying: boolean;
  onAccept: () => void;
  onReject: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  info,
  currentVersion,
  isNewUpdateAvailable,
  applying,
  onAccept,
  onReject,
}) => {
  if (!info) return null;

  return (
    <CandyModal
      open={open}
      title={isNewUpdateAvailable ? '✨ Actualizare Disponibilă!' : `🎉 ${info.title}`}
      onClose={onReject}
      closeable={false}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            borderRadius: 14,
            background: 'rgba(255, 212, 59, 0.16)',
            border: '1px solid rgba(255, 212, 59, 0.4)',
            fontSize: '0.82rem',
            fontWeight: 800,
          }}
        >
          <span style={{ color: '#FFE259' }}>Versiune nouă: v{info.version}</span>
          <span style={{ color: 'var(--text-muted)' }}>
            {isNewUpdateAvailable ? `Actuală: v${currentVersion}` : info.date}
          </span>
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 16,
            background: 'rgba(255, 255, 255, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#7DD3FC' }}>
            Ce este nou în această versiune:
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              fontSize: '0.86rem',
              lineHeight: 1.4,
            }}
          >
            {info.notes.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <button
            type="button"
            className="candy-btn candy-btn-green"
            style={{ width: '100%', fontSize: '1.02rem' }}
            disabled={applying}
            onClick={onAccept}
          >
            {isNewUpdateAvailable ? (
              <>
                <Sparkles size={18} aria-hidden="true" />
                {applying ? 'Se aplică actualizarea...' : 'Acceptă și Actualizează'}
              </>
            ) : (
              <>
                <Check size={18} aria-hidden="true" />
                Super, hai la joc!
              </>
            )}
          </button>

          {isNewUpdateAvailable && (
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ width: '100%', fontSize: '0.92rem' }}
              disabled={applying}
              onClick={onReject}
            >
              <X size={17} aria-hidden="true" />
              Rămân pe versiunea actuală
            </button>
          )}
        </div>
      </div>
    </CandyModal>
  );
};
