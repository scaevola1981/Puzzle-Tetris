import React from 'react';
import { Crown, Lock, Puzzle } from 'lucide-react';
import { CampaignLevel, PlayerProfile } from '../types/game';

interface CastlePuzzleBoardProps {
  profile: PlayerProfile;
  totalPieces?: number;
  compact?: boolean;
  levels?: CampaignLevel[];
  onSelectLevel?: (level: CampaignLevel) => void;
  onOpenCampaign?: () => void;
}

/**
 * Overarching Campaign Goal: "Castelul Bomboanelor" (20-piece 5x4 puzzle).
 * Every completed Campaign level reveals 1 tile of the illustrated Candy Castle!
 */
export const CastlePuzzleBoard: React.FC<CastlePuzzleBoardProps> = ({
  profile,
  totalPieces = 20,
  compact = false,
  levels = [],
  onSelectLevel,
  onOpenCampaign,
}) => {
  const pieces = Array.from({ length: totalPieces }, (_, i) => i + 1);
  const unlockedCount = pieces.filter((n) => (profile.campaignProgress[n]?.stars ?? 0) > 0).length;
  const completedAll = unlockedCount >= totalPieces;
  const highestCompleted = pieces.reduce(
    (max, n) => ((profile.campaignProgress[n]?.stars ?? 0) > 0 ? Math.max(max, n) : max),
    0
  );
  const nextLevelNum = Math.min(totalPieces, highestCompleted + 1);

  const WrapperTag = compact && onOpenCampaign ? 'button' : 'div';

  return (
    <WrapperTag
      type={compact && onOpenCampaign ? 'button' : undefined}
      onClick={compact && onOpenCampaign ? onOpenCampaign : undefined}
      className="candy-card"
      style={{
        width: '100%',
        padding: compact ? '10px 12px' : '14px',
        borderRadius: 20,
        textAlign: 'left',
        display: 'flex',
        flexDirection: compact ? 'row' : 'column',
        alignItems: compact ? 'center' : 'stretch',
        gap: compact ? 12 : 10,
        borderColor: completedAll
          ? 'rgba(255, 212, 59, 0.85)'
          : 'rgba(255, 166, 212, 0.35)',
        boxShadow: completedAll
          ? '0 0 24px rgba(255, 212, 59, 0.35), 0 12px 28px rgba(10, 2, 24, 0.36)'
          : undefined,
      }}
    >
      {/* Artwork + 5x4 Puzzle Overlay */}
      <div
        style={{
          position: 'relative',
          width: compact ? 105 : '100%',
          aspectRatio: '5 / 4',
          borderRadius: compact ? 12 : 16,
          overflow: 'hidden',
          flexShrink: 0,
          border: '2px solid rgba(255, 255, 255, 0.24)',
          background: '#1E0638',
        }}
      >
        <img
          src={`${import.meta.env.BASE_URL}icons/castel-puzzle.svg`}
          alt="Castelul Bomboanelor — Puzzle Campanie"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />

        {/* 5x4 Tile Mask */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gridTemplateRows: 'repeat(4, 1fr)',
          }}
        >
          {pieces.map((num) => {
            const isRevealed = (profile.campaignProgress[num]?.stars ?? 0) > 0;
            const isNext = num === nextLevelNum && !completedAll;
            const matchingLevel = levels.find((l) => l.nivel === num);

            if (isRevealed) {
              return (
                <div
                  key={num}
                  style={{
                    border: compact
                      ? '0.5px solid rgba(255,255,255,0.14)'
                      : '1px solid rgba(255,255,255,0.22)',
                    background: 'transparent',
                  }}
                />
              );
            }

            const clickable = !compact && isNext && matchingLevel && onSelectLevel;
            return (
              <div
                key={num}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                onClick={clickable ? () => onSelectLevel(matchingLevel) : undefined}
                onKeyDown={
                  clickable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectLevel(matchingLevel);
                        }
                      }
                    : undefined
                }
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isNext
                    ? 'rgba(147, 51, 234, 0.68)'
                    : 'rgba(30, 6, 56, 0.88)',
                  backdropFilter: 'blur(3px)',
                  border: isNext
                    ? '1.5px solid #FFE259'
                    : '1px solid rgba(255, 255, 255, 0.14)',
                  color: isNext ? '#FFE259' : 'rgba(255, 255, 255, 0.45)',
                  fontSize: compact ? '0.58rem' : '0.78rem',
                  fontWeight: 800,
                  cursor: clickable ? 'pointer' : 'default',
                }}
                title={
                  !compact
                    ? isNext
                      ? `Joacă Nivelul ${num} pentru a debloca această piesă!`
                      : `Piesa ${num} — finalizează Nivelul ${num}`
                    : undefined
                }
              >
                {!compact && (
                  <>
                    {isNext ? (
                      <Puzzle size={14} aria-hidden="true" />
                    ) : (
                      <Lock size={11} aria-hidden="true" />
                    )}
                    <span>{num}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Text / Progress */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontWeight: 800,
              fontSize: compact ? '0.9rem' : '1rem',
              color: '#FFE259',
            }}
          >
            {completedAll ? (
              <Crown size={16} aria-hidden="true" />
            ) : (
              <Puzzle size={16} aria-hidden="true" />
            )}
            Castelul Bomboanelor
          </span>
          <span style={{ fontSize: '0.82rem', fontWeight: 900, color: '#fff' }}>
            {unlockedCount}/{totalPieces}
          </span>
        </div>

        <div style={{ fontSize: compact ? '0.75rem' : '0.82rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
          {completedAll
            ? '🎉 Felicitări! Ai reconstruit întreg Castelul Bomboanelor!'
            : compact
              ? `Scopul tău: completează nivelurile din Campanie pentru a descoperi tabloul!`
              : `Fiecare nivel câștigat adaugă câte o piesă la puzzle! Următoarea piesă: Nivelul ${nextLevelNum}.`}
        </div>

        <div
          style={{
            height: 7,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.14)',
            overflow: 'hidden',
            marginTop: 2,
          }}
        >
          <div
            style={{
              width: `${(unlockedCount / totalPieces) * 100}%`,
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #FF6AA3, #FFE259, #4ADE80)',
              transition: 'width 0.35s ease',
            }}
          />
        </div>
      </div>
    </WrapperTag>
  );
};
