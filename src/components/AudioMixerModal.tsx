import React, { useState } from 'react';
import { Mic, MicOff, Minus, Music, Plus, Volume2, VolumeX } from 'lucide-react';
import { PlayerProfile } from '../types/game';
import { soundEngine } from '../engine/sound';
import { MUSIC_TRACKS, MusicTrackId, musicEngine } from '../engine/music';
import { voiceEngine } from '../engine/voice';
import { CandyModal } from './CandyModal';

interface AudioMixerModalProps {
  open: boolean;
  profile: PlayerProfile;
  onClose: () => void;
  onChangeSfxVolume: (nextVolume: number) => void;
  onChangeMusicVolume: (nextVolume: number) => void;
  onToggleVoice: () => void;
  onMuteAllToggle: () => void;
}

export const AudioMixerModal: React.FC<AudioMixerModalProps> = ({
  open,
  profile,
  onClose,
  onChangeSfxVolume,
  onChangeMusicVolume,
  onToggleVoice,
  onMuteAllToggle,
}) => {
  const sfxVol = profile.soundEnabled ? profile.sfxVolume : 0;
  const musicVol = profile.musicEnabled ? profile.musicVolume : 0;
  const allMuted = sfxVol === 0 && musicVol === 0;
  const [activeTrack, setActiveTrack] = useState<MusicTrackId>(() => musicEngine.getTrackId());

  const handleSelectTrack = (id: MusicTrackId) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setActiveTrack(id);
    if (musicVol <= 0) {
      onChangeMusicVolume(25);
      musicEngine.setVolume(25);
    }
    musicEngine.setTrack(id);
  };

  const adjustSfx = (delta: number) => {
    soundEngine.unlock();
    const next = Math.max(0, Math.min(100, Math.round((sfxVol + delta) / 10) * 10));
    onChangeSfxVolume(next);
    if (next > 0) {
      soundEngine.setVolume(next);
      soundEngine.playPlace();
    }
  };

  const adjustMusic = (delta: number) => {
    soundEngine.unlock();
    musicEngine.unlockAndStart();
    const next = Math.max(0, Math.min(100, Math.round((musicVol + delta) / 10) * 10));
    onChangeMusicVolume(next);
    musicEngine.setVolume(next);
    soundEngine.playClick();
  };

  return (
    <CandyModal open={open} title="🎚️ Control Sunet &amp; Volum" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Efecte Joc (VFX / SFX) */}
        <div
          style={{
            padding: 14,
            borderRadius: 18,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1.5px solid rgba(125, 211, 252, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              {sfxVol > 0 ? (
                <Volume2 size={19} color="#7DD3FC" aria-hidden="true" />
              ) : (
                <VolumeX size={19} color="#94A3B8" aria-hidden="true" />
              )}
              Efecte Joc (VFX / SFX)
            </span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: '#7DD3FC', fontSize: '1.05rem' }}>
              {sfxVol}%
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ width: 46, height: 46, padding: 0, flexShrink: 0 }}
              disabled={sfxVol <= 0}
              onClick={() => adjustSfx(-10)}
              aria-label="Scade volumul efectelor sonore"
            >
              <Minus size={20} aria-hidden="true" />
            </button>

            <div
              style={{
                flex: 1,
                height: 12,
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.14)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${sfxVol}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #38BDF8, #4ADE80)',
                  transition: 'width 0.18s ease',
                }}
              />
            </div>

            <button
              type="button"
              className="candy-btn candy-btn-blue"
              style={{ width: 46, height: 46, padding: 0, flexShrink: 0 }}
              disabled={sfxVol >= 100}
              onClick={() => adjustSfx(10)}
              aria-label="Crește volumul efectelor sonore"
            >
              <Plus size={20} aria-hidden="true" />
            </button>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Plasare piese, rotire, spargere linii, combo-uri și gheață
          </div>
        </div>

        {/* Muzică de Fundal (Ground Sound) */}
        <div
          style={{
            padding: 14,
            borderRadius: 18,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1.5px solid rgba(255, 212, 59, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <Music size={19} color={musicVol > 0 ? '#FFE259' : '#94A3B8'} aria-hidden="true" />
              Muzică de Fundal
            </span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: '#FFE259', fontSize: '1.05rem' }}>
              {musicVol}%
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ width: 46, height: 46, padding: 0, flexShrink: 0 }}
              disabled={musicVol <= 0}
              onClick={() => adjustMusic(-10)}
              aria-label="Scade volumul muzicii de fundal"
            >
              <Minus size={20} aria-hidden="true" />
            </button>

            <div
              style={{
                flex: 1,
                height: 12,
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.14)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${musicVol}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #FFE259, #FF6AA3)',
                  transition: 'width 0.18s ease',
                }}
              />
            </div>

            <button
              type="button"
              className="candy-btn candy-btn-gold"
              style={{ width: 46, height: 46, padding: 0, flexShrink: 0 }}
              disabled={musicVol >= 100}
              onClick={() => adjustMusic(10)}
              aria-label="Crește volumul muzicii de fundal"
            >
              <Plus size={20} aria-hidden="true" />
            </button>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Coloană sonoră de fundal — alege melodia preferată:
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
            {MUSIC_TRACKS.map((track) => {
              const selected = activeTrack === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectTrack(track.id)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 12,
                    border: selected
                      ? '2px solid #FFE259'
                      : '1px solid rgba(255, 255, 255, 0.16)',
                    background: selected
                      ? 'linear-gradient(135deg, rgba(255, 226, 89, 0.28), rgba(255, 106, 163, 0.22))'
                      : 'rgba(255, 255, 255, 0.06)',
                    color: selected ? '#FFF8D6' : '#E2E8F0',
                    fontWeight: 800,
                    fontSize: '0.78rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span>{track.emoji}</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {track.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Voce Încurajatoare quick toggle */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 16,
            background: 'rgba(255, 255, 255, 0.06)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.92rem' }}>
            {profile.voiceEnabled ? (
              <Mic size={18} color="#4ADE80" aria-hidden="true" />
            ) : (
              <MicOff size={18} color="#94A3B8" aria-hidden="true" />
            )}
            Voce Încurajatoare
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={profile.voiceEnabled}
            className={`candy-btn ${profile.voiceEnabled ? 'candy-btn-green' : 'candy-btn-ghost'}`}
            style={{ padding: '7px 14px', fontSize: '0.84rem' }}
            onClick={() => {
              voiceEngine.unlock();
              onToggleVoice();
            }}
          >
            {profile.voiceEnabled ? 'Activă' : 'Oprită'}
          </button>
        </div>

        {/* Mute / Unmute All */}
        <button
          type="button"
          className={`candy-btn ${allMuted ? 'candy-btn-green' : 'candy-btn-pink'}`}
          style={{ width: '100%' }}
          onClick={onMuteAllToggle}
        >
          {allMuted ? (
            <>
              <Volume2 size={18} aria-hidden="true" />
              Pornește Toate Sunetele
            </>
          ) : (
            <>
              <VolumeX size={18} aria-hidden="true" />
              Oprește Toate Sunetele (Mut)
            </>
          )}
        </button>
      </div>
    </CandyModal>
  );
};
