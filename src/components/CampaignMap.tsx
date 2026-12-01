import React, { useState } from 'react';
import { ArrowLeft, Award, Clock, HelpCircle, Lock, Move, Play, Sparkles, Star } from 'lucide-react';
import { CampaignLevel, PlayerProfile } from '../types/game';
import { COLOR_HEX, COLOR_LABELS_RO, getCampaignRandomBlockCount } from '../engine/gameLogic';
import { soundEngine } from '../engine/sound';
import { CandyModal } from './CandyModal';

interface CampaignMapProps {
  levels: CampaignLevel[];
  loading: boolean;
  error: string | null;
  profile: PlayerProfile;
  onBack: () => void;
  onStartLevel: (level: CampaignLevel) => void;
}

export const CampaignMap: React.FC<CampaignMapProps> = ({
  levels,
  loading,
  error,
  profile,
  onBack,
  onStartLevel,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<CampaignLevel | null>(null);
  const [showHint, setShowHint] = useState(false);

  const highestCompleted = levels.reduce((max, lvl) => {
    const prog = profile.campaignProgress[lvl.nivel];
    return prog && prog.stars > 0 ? Math.max(max, lvl.nivel) : max;
  }, 0);

  const totalStars = Object.values(profile.campaignProgress).reduce((sum, p) => sum + p.stars, 0);
  const maxStars = levels.length * 3;
  const artifacts = levels
    .filter((l) => profile.campaignProgress[l.nivel]?.artifactUnlocked)
    .map((l) => l.nume_artefact);

  const openLevel = (level: CampaignLevel) => {
    soundEngine.playClick();
    setShowHint(false);
    setSelectedLevel(level);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
      {/* Header */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <button
          type="button"
          className="icon-pill-btn"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          aria-label="Înapoi la meniu"
        >
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <div style={{ textAlign: 'center', flex: 1 }}>
          <h1 style={{ fontSize: '1.45rem' }}>Campanie cu Ghicitori</h1>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Rezolvă ghicitorile și colecționează artefacte
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            padding: '8px 12px',
            borderRadius: 14,
            background: 'rgba(255, 212, 59, 0.16)',
            border: '1.5px solid rgba(255, 212, 59, 0.45)',
            fontWeight: 800,
            color: '#FFE259',
          }}
        >
          <Star size={16} fill="#FFE259" aria-hidden="true" />
          <span>
            {totalStars}/{maxStars}
          </span>
        </div>
      </header>

      {/* Artifacts Shelf */}
      {artifacts.length > 0 && (
        <div className="candy-card" style={{ padding: '12px 14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.88rem',
              fontWeight: 800,
              color: '#FFE259',
              marginBottom: 8,
            }}
          >
            <Award size={16} aria-hidden="true" />
            <span>Artefacte Deblocate ({artifacts.length}/{levels.length})</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {artifacts.map((art) => (
              <span
                key={art}
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.12)',
                  border: '1px solid rgba(255, 212, 59, 0.35)',
                }}
              >
                ✨ {art}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Levels List */}
      {loading && (
        <div className="candy-card" style={{ textAlign: 'center', padding: 30 }}>
          Se încarcă ghicitorile din campanie...
        </div>
      )}

      {error && (
        <div className="candy-card" style={{ textAlign: 'center', color: '#FCA5A5' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 16 }}>
        {levels.map((level) => {
          const prog = profile.campaignProgress[level.nivel];
          const unlocked = level.nivel <= highestCompleted + 1;
          const stars = prog?.stars ?? 0;

          return (
            <button
              key={level.nivel}
              type="button"
              disabled={!unlocked}
              onClick={() => openLevel(level)}
              className="candy-card"
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '14px 16px',
                opacity: unlocked ? 1 : 0.52,
                borderColor:
                  level.nivel === highestCompleted + 1
                    ? 'rgba(255, 212, 59, 0.65)'
                    : 'rgba(255, 255, 255, 0.16)',
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  background: unlocked
                    ? 'linear-gradient(155deg, #FF6AA3 0%, #9B36F5 100%)'
                    : 'rgba(255, 255, 255, 0.1)',
                  boxShadow: unlocked ? '0 4px 12px rgba(225, 29, 103, 0.4)' : 'none',
                }}
              >
                {unlocked ? level.nivel : <Lock size={20} aria-hidden="true" />}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '1.02rem', marginBottom: 2 }}>
                  {level.titlu}
                </div>
                <div
                  style={{
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  {level.culoare_tinta && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <span
                        className="color-dot"
                        style={{ background: COLOR_HEX[level.culoare_tinta] }}
                      />
                      {COLOR_LABELS_RO[level.culoare_tinta]}
                    </span>
                  )}
                  {level.limita_mutari && <span>🎯 {level.limita_mutari} mutări</span>}
                  {level.limita_secunde && <span>⏱️ {level.limita_secunde}s</span>}
                  {getCampaignRandomBlockCount(level.nivel, level.blocuri_initiale_random) > 0 && (
                    <span>
                      🎲 +{getCampaignRandomBlockCount(level.nivel, level.blocuri_initiale_random)}{' '}
                      blocuri
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <div style={{ display: 'flex', gap: 2 }}>
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      size={16}
                      fill={s <= stars ? '#FFE259' : 'transparent'}
                      color={s <= stars ? '#FFE259' : 'rgba(255,255,255,0.28)'}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                {prog?.bestScore ? (
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {prog.bestScore} pct
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {/* Riddle Detail Modal */}
      <CandyModal
        open={selectedLevel !== null}
        title={selectedLevel ? `Nivelul ${selectedLevel.nivel}: ${selectedLevel.titlu}` : ''}
        onClose={() => setSelectedLevel(null)}
      >
        {selectedLevel && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                padding: 14,
                borderRadius: 18,
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1.5px solid rgba(255, 212, 59, 0.3)',
                fontSize: '0.98rem',
                lineHeight: 1.45,
                fontStyle: 'italic',
              }}
            >
              „{selectedLevel.ghicitoare}”
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {selectedLevel.limita_mutari && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 12px',
                    borderRadius: 12,
                    background: 'rgba(56, 189, 248, 0.16)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  <Move size={15} aria-hidden="true" />
                  Limită: {selectedLevel.limita_mutari} mutări
                </span>
              )}
              {selectedLevel.limita_secunde && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 12px',
                    borderRadius: 12,
                    background: 'rgba(255, 77, 141, 0.2)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  <Clock size={15} aria-hidden="true" />
                  Timp: {selectedLevel.limita_secunde} secunde
                </span>
              )}
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 12px',
                  borderRadius: 12,
                  background: 'rgba(255, 212, 59, 0.16)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: '#FFE259',
                }}
              >
                <Sparkles size={15} aria-hidden="true" />
                Artefact: {selectedLevel.nume_artefact}
              </span>
              {getCampaignRandomBlockCount(
                selectedLevel.nivel,
                selectedLevel.blocuri_initiale_random
              ) > 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 12px',
                    borderRadius: 12,
                    background: 'rgba(192, 107, 255, 0.22)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  🎲{' '}
                  {getCampaignRandomBlockCount(
                    selectedLevel.nivel,
                    selectedLevel.blocuri_initiale_random
                  )}{' '}
                  blocuri random pe tablă
                </span>
              )}
            </div>

            <div>
              <button
                type="button"
                className="candy-btn candy-btn-ghost"
                style={{ width: '100%', padding: '9px 14px', fontSize: '0.9rem' }}
                onClick={() => {
                  soundEngine.playClick();
                  setShowHint((prev) => !prev);
                }}
              >
                <HelpCircle size={17} aria-hidden="true" />
                {showHint ? 'Ascunde Indiciul' : 'Arată Indiciul'}
              </button>
              {showHint && (
                <p
                  style={{
                    margin: '8px 0 0',
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(74, 222, 128, 0.14)',
                    border: '1px solid rgba(74, 222, 128, 0.35)',
                    fontSize: '0.88rem',
                    color: '#D1FAE5',
                  }}
                >
                  💡 {selectedLevel.indiciu}
                </p>
              )}
            </div>

            <button
              type="button"
              className="candy-btn candy-btn-green"
              style={{ width: '100%', fontSize: '1.1rem', padding: '14px 20px' }}
              onClick={() => {
                soundEngine.playClick();
                const lvl = selectedLevel;
                setSelectedLevel(null);
                onStartLevel(lvl);
              }}
            >
              <Play size={20} fill="#fff" aria-hidden="true" />
              Începe Nivelul!
            </button>
          </div>
        )}
      </CandyModal>
    </div>
  );
};
