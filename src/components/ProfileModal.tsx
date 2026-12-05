import React, { useState } from 'react';
import {
  Award,
  Cloud,
  Copy,
  Download,
  Lock,
  Mic,
  MicOff,
  Music,
  Palette,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlayerProfile } from '../types/game';
import {
  exportProfileBackupString,
  importProfileBackupString,
  isCloudConfigured,
  restoreProfileFromCloud,
  syncProfileToCloud,
} from '../services/storage';
import { ACHIEVEMENTS, BOOSTER_EMOJI, VISUAL_THEMES } from '../engine/achievements';
import { soundEngine } from '../engine/sound';
import { musicEngine } from '../engine/music';
import { voiceEngine } from '../engine/voice';
import { APP_VERSION } from '../version';
import { CandyModal } from './CandyModal';

interface ProfileModalProps {
  open: boolean;
  profile: PlayerProfile;
  pendingUpdateVersion?: string | null;
  onOpenUpdateModal?: () => void;
  onCheckForUpdates?: () => Promise<'update' | 'up-to-date' | 'offline'>;
  onClose: () => void;
  onUpdateProfile: (next: PlayerProfile) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  profile,
  pendingUpdateVersion,
  onOpenUpdateModal,
  onCheckForUpdates,
  onClose,
  onUpdateProfile,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [restorePin, setRestorePin] = useState('');
  const [backupCodeInput, setBackupCodeInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cloudReady = isCloudConfigured();
  const totalStars = Object.values(profile.campaignProgress).reduce((s, p) => s + p.stars, 0);
  const unlockedSet = new Set(profile.unlockedAchievements ?? []);

  const handleSaveName = () => {
    const clean = nameInput.trim() || 'Jucător Dulce';
    soundEngine.playClick();
    onUpdateProfile({ ...profile, name: clean });
    setStatusMsg('Numele a fost actualizat!');
  };

  const handleCopyPin = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(profile.recoveryCode);
      setStatusMsg('Codul de recuperare a fost copiat!');
    } catch {
      setStatusMsg(`Codul tău este: ${profile.recoveryCode}`);
    }
  };

  const handleCloudSync = async () => {
    soundEngine.playClick();
    setBusy(true);
    const result = await syncProfileToCloud({ ...profile, name: nameInput.trim() || profile.name });
    setStatusMsg(result.message);
    setBusy(false);
  };

  const handleCloudRestore = async () => {
    soundEngine.playClick();
    setBusy(true);
    const result = await restoreProfileFromCloud(restorePin);
    if (result.ok && result.profile) {
      onUpdateProfile(result.profile);
      setNameInput(result.profile.name);
    }
    setStatusMsg(result.message);
    setBusy(false);
  };

  const handleCopyBackup = async () => {
    soundEngine.playClick();
    const str = exportProfileBackupString(profile);
    try {
      await navigator.clipboard.writeText(str);
      setStatusMsg('Codul complet de backup a fost copiat în clipboard!');
    } catch {
      setBackupCodeInput(str);
      setStatusMsg('Copiază textul generat în câmpul de mai jos.');
    }
  };

  const handleImportBackup = () => {
    soundEngine.playClick();
    const imported = importProfileBackupString(backupCodeInput);
    if (imported) {
      onUpdateProfile(imported);
      setNameInput(imported.name);
      setBackupCodeInput('');
      setStatusMsg(`Profilul lui ${imported.name} a fost restaurat!`);
    } else {
      setStatusMsg('Cod de backup invalid. Verifică dacă ai copiat tot textul.');
    }
  };

  return (
    <CandyModal open={open} title="Profil, Setări &amp; Salvare" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Voice, Music & SFX Settings */}
        <div
          style={{
            padding: 12,
            borderRadius: 16,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {/* Background Music Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Music size={18} color={profile.musicEnabled ? '#FFE259' : '#94A3B8'} aria-hidden="true" />
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>Muzică de Fundal</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Coloană sonoră veselă de joc
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.musicEnabled}
              className={`candy-btn ${profile.musicEnabled ? 'candy-btn-gold' : 'candy-btn-ghost'}`}
              style={{ padding: '7px 14px', fontSize: '0.84rem', flexShrink: 0 }}
              onClick={() => {
                soundEngine.playClick();
                const nextMusic = !profile.musicEnabled;
                musicEngine.unlockAndStart();
                musicEngine.setEnabled(nextMusic);
                onUpdateProfile({ ...profile, musicEnabled: nextMusic });
              }}
            >
              {profile.musicEnabled ? 'Activă' : 'Oprită'}
            </button>
          </div>

          {/* SFX Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {profile.soundEnabled ? (
                <Volume2 size={18} color="#7DD3FC" aria-hidden="true" />
              ) : (
                <VolumeX size={18} color="#94A3B8" aria-hidden="true" />
              )}
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>Efecte Sonore</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Marimba, clopoței, explozii
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.soundEnabled}
              className={`candy-btn ${profile.soundEnabled ? 'candy-btn-blue' : 'candy-btn-ghost'}`}
              style={{ padding: '7px 14px', fontSize: '0.84rem', flexShrink: 0 }}
              onClick={() => {
                const nextSound = !profile.soundEnabled;
                soundEngine.setEnabled(nextSound);
                if (nextSound) soundEngine.playClick();
                onUpdateProfile({ ...profile, soundEnabled: nextSound });
              }}
            >
              {profile.soundEnabled ? 'Active' : 'Oprite'}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {profile.voiceEnabled ? (
                <Mic size={18} color="#4ADE80" aria-hidden="true" />
              ) : (
                <MicOff size={18} color="#94A3B8" aria-hidden="true" />
              )}
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>Voce Încurajatoare</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Comentarii entuziaste în limba română
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.voiceEnabled}
              className={`candy-btn ${profile.voiceEnabled ? 'candy-btn-green' : 'candy-btn-ghost'}`}
              style={{ padding: '7px 14px', fontSize: '0.84rem', flexShrink: 0 }}
              onClick={() => {
                soundEngine.playClick();
                const nextVoice = !profile.voiceEnabled;
                voiceEngine.setEnabled(nextVoice);
                onUpdateProfile({ ...profile, voiceEnabled: nextVoice });
              }}
            >
              {profile.voiceEnabled ? 'Activă' : 'Oprită'}
            </button>
          </div>

          {profile.voiceEnabled && (
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ width: '100%', padding: '7px 12px', fontSize: '0.82rem' }}
              onClick={() => {
                voiceEngine.testVoice();
                setStatusMsg('Se redă vocea încurajatoare în română...');
              }}
            >
              <Volume2 size={15} aria-hidden="true" />
              Testează Vocea
            </button>
          )}
        </div>

        {/* Name */}
        <div>
          <label
            htmlFor="player-name-input"
            style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 700 }}
          >
            Nume Jucător
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="player-name-input"
              className="candy-input"
              value={nameInput}
              maxLength={20}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Numele tău..."
            />
            <button
              type="button"
              className="candy-btn candy-btn-green"
              style={{ padding: '10px 14px', flexShrink: 0 }}
              onClick={handleSaveName}
              aria-label="Salvează numele"
            >
              <Save size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Recovery PIN */}
        <div
          style={{
            padding: 12,
            borderRadius: 16,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 212, 59, 0.3)',
          }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
            Cod Unic de Recuperare (PIN fără parolă)
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <code
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.35rem',
                letterSpacing: '0.16em',
                color: '#FFE259',
                fontWeight: 700,
              }}
            >
              {profile.recoveryCode}
            </code>
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ padding: '7px 12px', fontSize: '0.85rem' }}
              onClick={handleCopyPin}
            >
              <Copy size={15} aria-hidden="true" />
              Copiază
            </button>
          </div>
        </div>

        {/* Lifetime Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, fontSize: '0.84rem' }}>
          <div style={{ padding: 10, borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
            <div style={{ color: 'var(--text-muted)' }}>Linii sparte total</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 900 }}>{profile.totalLinesCleared}</div>
          </div>
          <div style={{ padding: 10, borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
            <div style={{ color: 'var(--text-muted)' }}>Explozii Culoare x2</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#FF85B3' }}>
              {profile.totalColorExplosions}
            </div>
          </div>
        </div>

        {/* Visual Themes Picker */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 8 }}>
            <Palette size={17} color="#FFE259" aria-hidden="true" />
            <span>Teme Vizuale ({totalStars} ⭐)</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {VISUAL_THEMES.map((t) => {
              const unlocked = totalStars >= t.requiredStars;
              const selected = profile.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdateProfile({ ...profile, theme: t.id });
                    setStatusMsg(`Tema „${t.name}” a fost activată!`);
                  }}
                  style={{
                    padding: '10px 10px',
                    borderRadius: 14,
                    background: t.previewGrad,
                    border: selected
                      ? '2.5px solid #FFE259'
                      : '1.5px solid rgba(255, 255, 255, 0.22)',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    opacity: unlocked ? 1 : 0.48,
                  }}
                >
                  <span style={{ fontWeight: 800, fontSize: '0.86rem' }}>
                    {unlocked ? t.emoji : '🔒'} {t.name}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.8)' }}>
                    {selected
                      ? 'Activă'
                      : unlocked
                        ? 'Atinge pentru aplicare'
                        : `Necesită ${t.requiredStars} ⭐`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Achievements Gallery */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 8 }}>
            <Award size={17} color="#4ADE80" aria-hidden="true" />
            <span>
              Realizări &amp; Trofee ({unlockedSet.size}/{ACHIEVEMENTS.length})
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {ACHIEVEMENTS.map((ach) => {
              const done = unlockedSet.has(ach.id);
              return (
                <div
                  key={ach.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 12,
                    background: done ? 'rgba(74, 222, 128, 0.14)' : 'rgba(255,255,255,0.05)',
                    border: done
                      ? '1px solid rgba(74, 222, 128, 0.45)'
                      : '1px solid rgba(255,255,255,0.08)',
                    opacity: done ? 1 : 0.6,
                  }}
                >
                  <span style={{ fontSize: '1.25rem' }}>
                    {done ? ach.emoji : <Lock size={15} aria-hidden="true" />}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.84rem' }}>{ach.title}</div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{ach.desc}</div>
                  </div>
                  <span
                    style={{
                      fontSize: '0.76rem',
                      color: done ? '#4ADE80' : '#FFE259',
                      fontWeight: 800,
                      flexShrink: 0,
                    }}
                  >
                    {done ? '✅' : `+1 ${BOOSTER_EMOJI[ach.rewardBooster]}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cloud Sync (Firebase Free Spark) */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 8 }}>
            <Cloud size={17} color={cloudReady ? '#4ADE80' : '#94A3B8'} aria-hidden="true" />
            <span>Sincronizare Cloud {cloudReady ? '(Activă)' : '(Mod Local)'}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button
              type="button"
              className="candy-btn candy-btn-blue"
              style={{ flex: 1, padding: '10px 12px', fontSize: '0.88rem' }}
              disabled={busy}
              onClick={handleCloudSync}
            >
              <Upload size={16} aria-hidden="true" />
              Salvează în Cloud
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="candy-input"
              style={{ fontSize: '0.9rem', textTransform: 'uppercase' }}
              value={restorePin}
              onChange={(e) => setRestorePin(e.target.value)}
              placeholder="Introdu cod PIN pentru restaurare..."
            />
            <button
              type="button"
              className="candy-btn candy-btn-purple"
              style={{ padding: '10px 12px', flexShrink: 0, fontSize: '0.88rem' }}
              disabled={busy}
              onClick={handleCloudRestore}
            >
              <RefreshCw size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Offline Backup String */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 12 }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 700 }}>
            Transfer rapid fără server (Export / Import)
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ flex: 1, padding: '8px 12px', fontSize: '0.84rem' }}
              onClick={handleCopyBackup}
            >
              <Download size={15} aria-hidden="true" />
              Exportă Cod
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="candy-input"
              style={{ fontSize: '0.82rem' }}
              value={backupCodeInput}
              onChange={(e) => setBackupCodeInput(e.target.value)}
              placeholder="Lipește codul de backup aici..."
            />
            <button
              type="button"
              className="candy-btn candy-btn-gold"
              style={{ padding: '8px 12px', flexShrink: 0, fontSize: '0.84rem' }}
              onClick={handleImportBackup}
            >
              Importă
            </button>
          </div>
        </div>

        {/* App Version & Manual Update */}
        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.82rem',
              color: 'var(--text-muted)',
              fontWeight: 700,
            }}
          >
            <span>Versiune aplicație</span>
            <span style={{ color: '#fff', fontWeight: 800 }}>v{APP_VERSION}</span>
          </div>

          {pendingUpdateVersion && onOpenUpdateModal ? (
            <button
              type="button"
              className="candy-btn candy-btn-green"
              style={{ width: '100%', padding: '10px 14px', fontSize: '0.9rem' }}
              onClick={onOpenUpdateModal}
            >
              <Sparkles size={17} aria-hidden="true" />
              Actualizează acum la v{pendingUpdateVersion}
            </button>
          ) : (
            onCheckForUpdates && (
              <button
                type="button"
                className="candy-btn candy-btn-ghost"
                style={{ width: '100%', padding: '9px 14px', fontSize: '0.86rem' }}
                disabled={checkingUpdate}
                onClick={async () => {
                  setCheckingUpdate(true);
                  const result = await onCheckForUpdates();
                  setCheckingUpdate(false);
                  if (result === 'update') {
                    onClose();
                  } else if (result === 'up-to-date') {
                    setStatusMsg(`Ești deja la ultima versiune (v${APP_VERSION})!`);
                  } else {
                    setStatusMsg('Nu am putut verifica actualizările (verifică conexiunea la internet).');
                  }
                }}
              >
                <RefreshCw size={15} aria-hidden="true" />
                {checkingUpdate ? 'Se verifică...' : 'Verifică actualizări'}
              </button>
            )
          )}
        </div>

        {statusMsg && (
          <div
            role="status"
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(255, 212, 59, 0.16)',
              border: '1px solid rgba(255, 212, 59, 0.4)',
              fontSize: '0.86rem',
              color: '#FFF3B0',
              fontWeight: 700,
            }}
          >
            {statusMsg}
          </div>
        )}
      </div>
    </CandyModal>
  );
};
