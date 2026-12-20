import React from 'react';
import {
  Calendar,
  Compass,
  Crown,
  Gamepad2,
  Mic,
  MicOff,
  Music,
  Share,
  Sparkles,
  Star,
  Swords,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlayerProfile } from '../types/game';
import { soundEngine } from '../engine/sound';
import { getTodayDateKey } from '../services/leaderboard';
import { CastlePuzzleBoard } from './CastlePuzzleBoard';

interface HomeScreenProps {
  profile: PlayerProfile;
  totalLevels: number;
  hasClassicSave: boolean;
  pendingUpdateVersion?: string | null;
  onOpenUpdateModal?: () => void;
  onOpenCampaign: () => void;
  onStartClassic: (resume: boolean) => void;
  onStartMatch3: () => void;
  onStartDaily: () => void;
  onOpenLeaderboard: () => void;
  onOpenMultiplayer: () => void;
  onOpenProfile: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleVoice: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  totalLevels,
  hasClassicSave,
  pendingUpdateVersion,
  onOpenUpdateModal,
  onOpenCampaign,
  onStartClassic,
  onStartMatch3,
  onStartDaily,
  onOpenLeaderboard,
  onOpenMultiplayer,
  onOpenProfile,
  onToggleSound,
  onToggleMusic,
  onToggleVoice,
}) => {
  const totalStars = Object.values(profile.campaignProgress).reduce((s, p) => s + p.stars, 0);
  const chapter1Done = Array.from({ length: 20 }, (_, i) => i + 1).every(
    (n) => (profile.campaignProgress[n]?.stars ?? 0) > 0
  );
  const todayDone = profile.lastDailyDate === getTodayDateKey();
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, justifyContent: 'space-between' }}>
      {/* Top Bar */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <button
          type="button"
          className="candy-btn candy-btn-ghost"
          style={{ padding: '8px 14px', fontSize: '0.9rem', borderRadius: 16 }}
          onClick={() => {
            soundEngine.playClick();
            onOpenProfile();
          }}
        >
          <User size={18} aria-hidden="true" />
          <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {profile.name}
          </span>
        </button>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="icon-pill-btn"
            onClick={onToggleMusic}
            aria-label={
              profile.musicEnabled
                ? 'Oprește muzica de fundal'
                : 'Pornește muzica de fundal'
            }
            title="Muzică de Fundal"
            style={{ opacity: profile.musicEnabled ? 1 : 0.55 }}
          >
            <Music size={20} color={profile.musicEnabled ? '#FFE259' : '#fff'} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="icon-pill-btn"
            onClick={onToggleVoice}
            aria-label={
              profile.voiceEnabled
                ? 'Dezactivează vocea încurajatoare'
                : 'Activează vocea încurajatoare'
            }
            title="Voce Încurajatoare"
          >
            {profile.voiceEnabled ? (
              <Mic size={20} color="#4ADE80" aria-hidden="true" />
            ) : (
              <MicOff size={20} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="icon-pill-btn"
            onClick={onToggleSound}
            aria-label={profile.soundEnabled ? 'Dezactivează sunetul' : 'Activează sunetul'}
            title="Efecte Sonore"
          >
            {profile.soundEnabled ? (
              <Volume2 size={21} aria-hidden="true" />
            ) : (
              <VolumeX size={21} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Hero Logo */}
      <section style={{ textAlign: 'center', padding: '4px 0' }}>
        <img
          src={`${import.meta.env.BASE_URL}icons/logo.svg`}
          alt="Logo Bomboane Bloc"
          width={98}
          height={98}
          style={{
            width: 98,
            height: 98,
            borderRadius: 24,
            display: 'block',
            margin: '0 auto 12px',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45), 0 0 24px rgba(255, 106, 163, 0.35)',
          }}
        />

        <h1
          style={{
            fontSize: '2.25rem',
            lineHeight: 1.05,
            background: 'linear-gradient(180deg, #FFFFFF 0%, #FFE259 60%, #FF85B3 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.45))',
          }}
        >
          Bomboane Bloc
        </h1>
        <p style={{ margin: '6px 0 0', fontSize: '0.94rem', color: 'var(--text-muted)', fontWeight: 700 }}>
          Potrivește jeleuri, sparge linii &amp; declanșează Explozii de Culoare!
        </p>

        {/* Quick Stats Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 8,
            marginTop: 14,
          }}
        >
          <div className="candy-card" style={{ padding: '10px 8px', borderRadius: 18 }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              RECORD
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                fontSize: '1.05rem',
                fontWeight: 900,
                color: '#FFE259',
              }}
            >
              <Crown size={15} aria-hidden="true" />
              {profile.highScoreClassic}
            </div>
          </div>

          <div className="candy-card" style={{ padding: '10px 8px', borderRadius: 18 }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              STELE
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                fontSize: '1.05rem',
                fontWeight: 900,
                color: '#7DD3FC',
              }}
            >
              <Star size={15} fill="#7DD3FC" aria-hidden="true" />
              {totalStars}/{totalLevels * 3}
            </div>
          </div>

          <div className="candy-card" style={{ padding: '10px 8px', borderRadius: 18 }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              VICTORII 1v1
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                fontSize: '1.05rem',
                fontWeight: 900,
                color: '#FF85B3',
              }}
            >
              <Sparkles size={15} aria-hidden="true" />
              {profile.multiplayerWins}
            </div>
          </div>
        </div>
      </section>

      {/* Overarching Goal: Castelul Bomboanelor (1–20) or Palatul Cristalelor (21–40) */}
      <CastlePuzzleBoard
        profile={profile}
        totalPieces={20}
        startLevel={chapter1Done ? 21 : 1}
        title={chapter1Done ? 'Palatul Cristalelor' : 'Castelul Bomboanelor'}
        imageSrc={
          chapter1Done
            ? `${import.meta.env.BASE_URL}icons/palat-cristale-puzzle.svg`
            : `${import.meta.env.BASE_URL}icons/castel-puzzle.svg`
        }
        completedMessage="🎉 Felicitări! Ai reconstruit întreg Palatul Cristalelor!"
        compact
        onOpenCampaign={() => {
          soundEngine.playClick();
          onOpenCampaign();
        }}
      />

      {/* Main Mode Buttons */}
      <nav aria-label="Moduri de joc" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <button
          type="button"
          className="candy-btn candy-btn-pink"
          style={{ width: '100%', padding: '16px 20px', fontSize: '1.15rem', justifyContent: 'space-between' }}
          onClick={() => {
            soundEngine.playClick();
            onOpenCampaign();
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Compass size={23} aria-hidden="true" />
            Campanie
          </span>
          <span
            style={{
              fontSize: '0.8rem',
              padding: '3px 10px',
              borderRadius: 999,
              background: 'rgba(0,0,0,0.22)',
            }}
          >
            {totalLevels} Nivele
          </span>
        </button>

        {hasClassicSave ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
            <button
              type="button"
              className="candy-btn candy-btn-green"
              style={{ padding: '16px 18px', fontSize: '1.1rem' }}
              onClick={() => {
                soundEngine.playClick();
                onStartClassic(true);
              }}
            >
              <Gamepad2 size={22} aria-hidden="true" />
              Continuă Joc Clasic
            </button>
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ padding: '14px 14px', fontSize: '0.9rem' }}
              onClick={() => {
                soundEngine.playClick();
                onStartClassic(false);
              }}
            >
              Joc Nou
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="candy-btn candy-btn-green"
            style={{ width: '100%', padding: '16px 20px', fontSize: '1.15rem', justifyContent: 'space-between' }}
            onClick={() => {
              soundEngine.playClick();
              onStartClassic(false);
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <Gamepad2 size={23} aria-hidden="true" />
              Joc Nou (Clasic)
            </span>
            <span
              style={{
                fontSize: '0.8rem',
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(0,0,0,0.2)',
              }}
            >
              8×8 Infinit
            </span>
          </button>
        )}

        <button
          type="button"
          className="candy-btn candy-btn-gold"
          style={{
            width: '100%',
            padding: '14px 20px',
            fontSize: '1.08rem',
            justifyContent: 'space-between',
            background: 'linear-gradient(180deg, #FFB84D 0%, #F97316 100%)',
            color: '#FFFFFF',
          }}
          onClick={() => {
            soundEngine.playClick();
            onStartMatch3();
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Sparkles size={21} aria-hidden="true" />
            Candy Swap
          </span>
          <span
            style={{
              fontSize: '0.8rem',
              padding: '3px 10px',
              borderRadius: 999,
              background: 'rgba(0,0,0,0.22)',
            }}
          >
            20 Nivele 🍬
          </span>
        </button>

        <button
          type="button"
          className="candy-btn candy-btn-blue"
          style={{ width: '100%', padding: '15px 20px', fontSize: '1.12rem', justifyContent: 'space-between' }}
          onClick={() => {
            soundEngine.playClick();
            onOpenMultiplayer();
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Swords size={22} aria-hidden="true" />
            Multiplayer
          </span>
          <span
            style={{
              fontSize: '0.8rem',
              padding: '3px 10px',
              borderRadius: 999,
              background: 'rgba(0,0,0,0.2)',
            }}
          >
            Asincron &amp; 1v1
          </span>
        </button>

        {/* Secondary Row: Provocarea Zilei + Clasament Global */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            type="button"
            className="candy-btn candy-btn-purple"
            style={{ padding: '12px 10px', fontSize: '0.92rem' }}
            onClick={() => {
              soundEngine.playClick();
              onStartDaily();
            }}
          >
            <Calendar size={18} aria-hidden="true" />
            <span>
              Zilnic {todayDone ? '✅' : profile.dailyStreak > 0 ? `🔥${profile.dailyStreak}` : ''}
            </span>
          </button>

          <button
            type="button"
            className="candy-btn candy-btn-gold"
            style={{ padding: '12px 10px', fontSize: '0.92rem' }}
            onClick={() => {
              soundEngine.playClick();
              onOpenLeaderboard();
            }}
          >
            <Trophy size={18} aria-hidden="true" />
            <span>Clasament</span>
          </button>
        </div>

        {/* Deferred Update Button (visible whenever a newer version is available after user rejected) */}
        {pendingUpdateVersion && onOpenUpdateModal && (
          <button
            type="button"
            className="candy-btn candy-btn-ghost"
            style={{
              width: '100%',
              padding: '10px 14px',
              fontSize: '0.86rem',
              justifyContent: 'space-between',
              background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.22), rgba(56, 189, 248, 0.2))',
              border: '1.5px solid rgba(74, 222, 128, 0.65)',
              color: '#ECFDF5',
              boxShadow: '0 6px 18px rgba(74, 222, 128, 0.2)',
            }}
            onClick={onOpenUpdateModal}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} color="#FFE259" aria-hidden="true" />
              Actualizare disponibilă (v{pendingUpdateVersion})
            </span>
            <span
              style={{
                fontSize: '0.76rem',
                fontWeight: 900,
                padding: '3px 9px',
                borderRadius: 999,
                background: 'rgba(74, 222, 128, 0.3)',
                color: '#BBF7D0',
              }}
            >
              Actualizează
            </span>
          </button>
        )}
      </nav>

      {/* iOS Safari Add to Home Screen Tip */}
      {!isStandalone && (
        <div
          className="candy-card"
          style={{
            padding: '10px 14px',
            borderRadius: 18,
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Share size={18} style={{ flexShrink: 0, color: '#7DD3FC' }} aria-hidden="true" />
          <span>
            <strong style={{ color: '#fff' }}>Pe iPhone / iPad:</strong> apasă <em>Distribuie</em> →{' '}
            <em>Adaugă pe ecranul principal</em> pentru mod full-screen și joc offline!
          </span>
        </div>
      )}
    </div>
  );
};
