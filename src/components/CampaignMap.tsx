import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Clock,
  HelpCircle,
  Lock,
  Map as MapIcon,
  Move,
  Play,
  Sparkles,
  Star,
} from 'lucide-react';
import { CampaignLevel, PlayerProfile } from '../types/game';
import {
  COLOR_HEX,
  COLOR_LABELS_RO,
  FIGURINE_IDS,
  getCampaignRandomBlockCount,
} from '../engine/gameLogic';
import { TRAP_INFO_RO } from '../services/multiplayer';
import { soundEngine } from '../engine/sound';
import { CandyModal } from './CandyModal';
import { CastlePuzzleBoard } from './CastlePuzzleBoard';
import { FIGURINE_META, FigurineIcon } from './FigurineIcon';

const ARTIFACT_ICONS = [
  '💧', '🍒', '☀️', '🍀', '⚡', '❄️', '🌈', '👑', '🗝️', '🏆',
  '⭐', '⏳', '🍯', '🪄', '💎', '🌟', '💍', '🔮', '🍇', '🎖️',
  '💠', '🌟', '♦️', '❇️', '👑', '☀️', '🏆', '🔮', '🔱', '🧭',
  '🪄', '🕯️', '🔐', '🛡️', '🪐', '🏯', '🌀', '🎵', '⌛', '👑',
];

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
  const [activeTab, setActiveTab] = useState<'map' | 'codex'>('map');
  const [activeChapter, setActiveChapter] = useState<1 | 2>(1);
  const [selectedLevel, setSelectedLevel] = useState<CampaignLevel | null>(null);
  const [showHint, setShowHint] = useState(false);

  const chapter1Levels = levels.filter((l) => (l.capitol ?? (l.nivel <= 20 ? 1 : 2)) === 1);
  const chapter2Levels = levels.filter((l) => (l.capitol ?? (l.nivel <= 20 ? 1 : 2)) === 2);

  const isDevLocalhost = import.meta.env.DEV;

  const chapter1CompletedCount = chapter1Levels.filter(
    (l) => (profile.campaignProgress[l.nivel]?.stars ?? 0) > 0
  ).length;
  const chapter1Completed =
    isDevLocalhost ||
    (chapter1Levels.length >= 20 && chapter1CompletedCount >= chapter1Levels.length);

  const isLevelUnlocked = (level: CampaignLevel): boolean => {
    if (isDevLocalhost) return true;
    const ch = level.capitol ?? (level.nivel <= 20 ? 1 : 2);
    const alreadyCleared = (profile.campaignProgress[level.nivel]?.stars ?? 0) > 0;
    if (ch === 1) {
      return (
        level.nivel === 1 ||
        alreadyCleared ||
        (profile.campaignProgress[level.nivel - 1]?.stars ?? 0) > 0
      );
    }
    if (!chapter1Completed) return false;
    return (
      level.nivel === 21 ||
      alreadyCleared ||
      (profile.campaignProgress[level.nivel - 1]?.stars ?? 0) > 0
    );
  };

  const shownLevels = activeChapter === 1 ? chapter1Levels : chapter2Levels;
  const nextPlayableInChapter = shownLevels.find(
    (l) => isLevelUnlocked(l) && (profile.campaignProgress[l.nivel]?.stars ?? 0) === 0
  )?.nivel;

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
            {isDevLocalhost
              ? '🧪 Mod Test Local — toate nivelele 1–40 deschise'
              : 'Rezolvă ghicitorile și colecționează artefacte'}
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

      {/* Hartă / Codex Switcher */}
      <div
        role="tablist"
        aria-label="Secțiuni Campanie"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          padding: 5,
          borderRadius: 18,
          background: 'rgba(255, 255, 255, 0.08)',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'map'}
          className={`candy-btn ${activeTab === 'map' ? 'candy-btn-pink' : 'candy-btn-ghost'}`}
          style={{ padding: '10px 12px', fontSize: '0.92rem' }}
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('map');
          }}
        >
          <MapIcon size={17} aria-hidden="true" />
          Hartă
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'codex'}
          className={`candy-btn ${activeTab === 'codex' ? 'candy-btn-purple' : 'candy-btn-ghost'}`}
          style={{ padding: '10px 12px', fontSize: '0.92rem' }}
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('codex');
          }}
        >
          <BookOpen size={17} aria-hidden="true" />
          Codex ({artifacts.length}/{levels.length || 40})
        </button>
      </div>

      {/* Chapter 1 / Chapter 2 Switcher */}
      {activeTab === 'map' && chapter2Levels.length > 0 && (
        <div
          role="tablist"
          aria-label="Etape Campanie"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            padding: 4,
            borderRadius: 16,
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeChapter === 1}
            className={`candy-btn ${activeChapter === 1 ? 'candy-btn-gold' : 'candy-btn-ghost'}`}
            style={{ padding: '8px 10px', fontSize: '0.84rem' }}
            onClick={() => {
              soundEngine.playClick();
              setActiveChapter(1);
            }}
          >
            🏰 Etapa 1 (1–20)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeChapter === 2}
            className={`candy-btn ${activeChapter === 2 ? 'candy-btn-blue' : 'candy-btn-ghost'}`}
            style={{ padding: '8px 10px', fontSize: '0.84rem' }}
            onClick={() => {
              soundEngine.playClick();
              setActiveChapter(2);
            }}
          >
            {chapter1Completed ? '💎' : '🔒'} Etapa 2 (21–40)
          </button>
        </div>
      )}

      {/* Full Interactive 5x4 Puzzle Goal for the Active Chapter */}
      {activeTab === 'map' && activeChapter === 1 && (
        <CastlePuzzleBoard
          profile={profile}
          totalPieces={20}
          startLevel={1}
          title="Castelul Bomboanelor"
          imageSrc={`${import.meta.env.BASE_URL}icons/castel-puzzle.svg`}
          levels={chapter1Levels}
          onSelectLevel={openLevel}
        />
      )}

      {activeTab === 'map' && activeChapter === 2 && (
        <>
          <CastlePuzzleBoard
            profile={profile}
            totalPieces={20}
            startLevel={21}
            title="Palatul Cristalelor"
            imageSrc={`${import.meta.env.BASE_URL}icons/palat-cristale-puzzle.svg`}
            locked={!chapter1Completed}
            lockedReason={`Blocat! Termină toate cele 20 de nivele din Etapa 1 (${chapter1CompletedCount}/20 completate) pentru a debloca Palatul Cristalelor.`}
            completedMessage="🎉 Felicitări! Ai reconstruit întreg Palatul Cristalelor!"
            levels={chapter2Levels}
            onSelectLevel={openLevel}
          />
          {!chapter1Completed && (
            <div
              className="candy-card"
              style={{
                padding: '11px 14px',
                borderRadius: 16,
                borderColor: 'rgba(255, 212, 59, 0.45)',
                background: 'rgba(255, 212, 59, 0.1)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: '0.84rem',
                fontWeight: 700,
                color: '#FFF3B0',
              }}
            >
              <Lock size={18} color="#FFE259" style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>
                Nivelele 21–40 sunt vizibile, dar blocate momentan. Finalizează toate cele 20 de
                nivele din Etapa 1 ({chapter1CompletedCount}/20) pentru a le debloca pe rând!
              </span>
            </div>
          )}
        </>
      )}

      {/* Artifacts Shelf (Map quick preview) */}
      {activeTab === 'map' && artifacts.length > 0 && (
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

      {/* Levels List (Hartă) */}
      {activeTab === 'map' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 16 }}>
        {shownLevels.map((level) => {
          const prog = profile.campaignProgress[level.nivel];
          const unlocked = isLevelUnlocked(level);
          const stars = prog?.stars ?? 0;
          const isNext = unlocked && level.nivel === nextPlayableInChapter;
          const isChapter2 = (level.capitol ?? (level.nivel <= 20 ? 1 : 2)) === 2;
          const figurineEntries = level.tinte_figurine
            ? FIGURINE_IDS.filter((f) => (level.tinte_figurine?.[f] ?? 0) > 0).map((f) => ({
                id: f,
                count: level.tinte_figurine?.[f] ?? 0,
              }))
            : [];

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
                borderColor: isNext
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
                    ? isChapter2
                      ? 'linear-gradient(155deg, #38BDF8 0%, #6D28D9 100%)'
                      : 'linear-gradient(155deg, #FF6AA3 0%, #9B36F5 100%)'
                    : 'rgba(255, 255, 255, 0.1)',
                  boxShadow: unlocked
                    ? isChapter2
                      ? '0 4px 12px rgba(56, 189, 248, 0.35)'
                      : '0 4px 12px rgba(225, 29, 103, 0.4)'
                    : 'none',
                }}
              >
                {unlocked ? level.nivel : <Lock size={20} aria-hidden="true" />}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '1.02rem', marginBottom: 3 }}>
                  {!unlocked && isChapter2 ? `Nivel ${level.nivel}: ` : ''}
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
                  {figurineEntries.map((entry) => (
                    <span
                      key={entry.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: 'rgba(255, 255, 255, 0.1)',
                        color: '#fff',
                        fontWeight: 800,
                      }}
                    >
                      <FigurineIcon id={entry.id} size={13} />
                      <span>{entry.count}</span>
                    </span>
                  ))}
                  {level.limita_mutari && <span>🎯 {level.limita_mutari} mutări</span>}
                  {level.limita_secunde && <span>⏱️ {level.limita_secunde}s</span>}
                  {level.fara_boostere && <span>🛡️ Fără boostere</span>}
                  {!isChapter2 &&
                    getCampaignRandomBlockCount(level.nivel, level.blocuri_initiale_random) > 0 && (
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
      )}

      {/* Codex View: All 10 Artifacts + Bonuses & Traps Legend */}
      {activeTab === 'codex' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 18 }}>
          {/* Collection Progress */}
          <div className="candy-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: '0.96rem', color: '#FFE259' }}>
                ✨ Colecția de Artefacte
              </span>
              <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                {artifacts.length} / {levels.length}
              </span>
            </div>
            <div
              style={{
                height: 9,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.12)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${levels.length ? (artifacts.length / levels.length) * 100 : 0}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #FF6AA3, #FFE259, #4ADE80)',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>

          {/* Artifacts Grid grouped by Chapter */}
          {[
            { heading: '🏰 Etapa 1 — Castelul Bomboanelor (1–20)', list: chapter1Levels, offset: 0 },
            { heading: '💎 Etapa 2 — Palatul Cristalelor (21–40)', list: chapter2Levels, offset: 20 },
          ].map(
            (group) =>
              group.list.length > 0 && (
                <React.Fragment key={group.heading}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      color: '#7DD3FC',
                      padding: '4px 4px 0',
                    }}
                  >
                    {group.heading}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                    {group.list.map((lvl, idx) => {
                      const prog = profile.campaignProgress[lvl.nivel];
                      const unlocked = Boolean(prog?.artifactUnlocked);
                      const stars = prog?.stars ?? 0;
                      const icon = ARTIFACT_ICONS[(group.offset + idx) % ARTIFACT_ICONS.length];

                      return (
                        <div
                          key={lvl.nivel}
                          className="candy-card"
                          style={{
                            padding: '12px 11px',
                            borderRadius: 18,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            opacity: unlocked ? 1 : 0.62,
                            borderColor: unlocked
                              ? 'rgba(255, 212, 59, 0.5)'
                              : 'rgba(255, 255, 255, 0.12)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span
                              style={{
                                width: 36,
                                height: 36,
                                borderRadius: 12,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '1.25rem',
                                background: unlocked
                                  ? 'linear-gradient(145deg, rgba(255,212,59,0.28), rgba(255,106,163,0.28))'
                                  : 'rgba(255,255,255,0.08)',
                              }}
                            >
                              {unlocked ? icon : <Lock size={16} aria-hidden="true" />}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 800 }}>
                              Nivel {lvl.nivel}
                            </span>
                          </div>

                          <div style={{ fontWeight: 800, fontSize: '0.88rem', lineHeight: 1.2 }}>
                            {lvl.nume_artefact}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {unlocked ? lvl.titlu : 'Blocat — completează nivelul'}
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginTop: 'auto',
                              paddingTop: 4,
                            }}
                          >
                            <div style={{ display: 'flex', gap: 2 }}>
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  size={13}
                                  fill={s <= stars ? '#FFE259' : 'transparent'}
                                  color={s <= stars ? '#FFE259' : 'rgba(255,255,255,0.25)'}
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                            <span style={{ fontSize: '0.72rem', color: '#7DD3FC', fontWeight: 800 }}>
                              {prog?.bestScore ? `${prog.bestScore} pct` : '—'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </React.Fragment>
              )
          )}

          {/* Short Legend: Bonuses & Traps */}
          <div className="candy-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#FFE259' }}>
              📖 Legendă Bonusuri &amp; Capcane
            </div>

            <div style={{ fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ padding: '7px 10px', borderRadius: 12, background: 'rgba(255,255,255,0.06)' }}>
                <strong>💎 Colectare Figurine (Etapa 2):</strong> sparge linii complete prin blocurile
                cu figurine (Diamant, Stea, Rubin, Smarald, Ametist) pentru a le colecta fără boostere!
              </div>
              <div style={{ padding: '7px 10px', borderRadius: 12, background: 'rgba(255,255,255,0.06)' }}>
                <strong>🌈 Explozie de Culoare ×2:</strong> o linie completă dintr-o singură culoare
                oferă puncte duble!
              </div>
              <div style={{ padding: '7px 10px', borderRadius: 12, background: 'rgba(255,255,255,0.06)' }}>
                <strong>🔥 Combo Multiplu:</strong> 2, 3 sau 4+ linii sparte deodată multiplică scorul
                exponențial și încarcă o capcană 1v1.
              </div>
              <div style={{ padding: '7px 10px', borderRadius: 12, background: 'rgba(255,255,255,0.06)' }}>
                <strong>🔒 Caramel &amp; ❄️ Gheață:</strong> obstacole care se sparg automat când
                completezi o linie ce trece prin ele.
              </div>
              {Object.entries(TRAP_INFO_RO).map(([key, info]) => (
                <div
                  key={key}
                  style={{ padding: '7px 10px', borderRadius: 12, background: 'rgba(255,255,255,0.06)' }}
                >
                  <strong>
                    {info.emoji} {info.name}:
                  </strong>{' '}
                  {info.desc}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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
              {selectedLevel.tinte_figurine &&
                FIGURINE_IDS.filter((f) => (selectedLevel.tinte_figurine?.[f] ?? 0) > 0).map((f) => (
                  <span
                    key={f}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 11px',
                      borderRadius: 12,
                      background: 'rgba(255, 255, 255, 0.12)',
                      border: `1px solid ${FIGURINE_META[f].accent}55`,
                      fontSize: '0.84rem',
                      fontWeight: 800,
                    }}
                  >
                    <FigurineIcon id={f} size={16} />
                    <span>
                      {FIGURINE_META[f].shortRo}: {selectedLevel.tinte_figurine?.[f]}
                    </span>
                  </span>
                ))}
              {selectedLevel.fara_boostere && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 12px',
                    borderRadius: 12,
                    background: 'rgba(244, 63, 94, 0.18)',
                    border: '1px solid rgba(251, 113, 133, 0.4)',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    color: '#FECDD3',
                  }}
                >
                  🛡️ Fără boostere ajutătoare
                </span>
              )}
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
