import React, { useState } from 'react';
import { ArrowLeft, Bot, Clock, Copy, Link2, Play, Shield, Sparkles, Swords, Users } from 'lucide-react';
import { AsyncChallengeData, MatchType, MultiplayerRoomState, PlayerProfile } from '../types/game';
import {
  RoomConnection,
  TRAP_INFO_RO,
  fetchAsyncChallengeByCode,
  generateRoomCode,
  generateSeed,
} from '../services/multiplayer';
import { isCloudConfigured } from '../services/storage';
import { soundEngine } from '../engine/sound';

interface MultiplayerHubProps {
  profile: PlayerProfile;
  myPlayerId: string;
  onBack: () => void;
  onStartAsyncChallenge: (challenge: AsyncChallengeData) => void;
  onEnterLiveRoom: (conn: RoomConnection, room: MultiplayerRoomState) => void;
}

export const MultiplayerHub: React.FC<MultiplayerHubProps> = ({
  profile,
  myPlayerId,
  onBack,
  onStartAsyncChallenge,
  onEnterLiveRoom,
}) => {
  const [tab, setTab] = useState<'live' | 'async'>('live');
  const [matchType, setMatchType] = useState<MatchType>('survivor');
  const [joinCode, setJoinCode] = useState('');
  const [asyncCodeInput, setAsyncCodeInput] = useState('');
  const [waitingRoom, setWaitingRoom] = useState<MultiplayerRoomState | null>(null);
  const [waitingConn, setWaitingConn] = useState<RoomConnection | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cloudReady = isCloudConfigured();

  const handleCreateRoom = async () => {
    soundEngine.playClick();
    setBusy(true);
    setStatusMsg(null);
    const code = generateRoomCode();
    const conn = new RoomConnection(code, myPlayerId, (updated) => {
      setWaitingRoom(updated);
      if (updated.status === 'playing' && Object.keys(updated.players).length >= 2) {
        onEnterLiveRoom(conn, updated);
      }
    });
    const created = await conn.createRoom(profile.name, matchType, matchType === 'timed' ? 120 : 0);
    setWaitingConn(conn);
    setWaitingRoom(created);
    setBusy(false);
  };

  const handleJoinRoom = async () => {
    soundEngine.playClick();
    const clean = joinCode.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) {
      setStatusMsg('Introdu un cod de cameră valid din 4 cifre.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    const conn = new RoomConnection(clean, myPlayerId, (updated) => {
      setWaitingRoom(updated);
    });
    const joined = await conn.joinRoom(profile.name);
    if (!joined) {
      conn.disconnect();
      setStatusMsg(`Nu am găsit camera ${clean}. Verifică codul și încearcă din nou.`);
      setBusy(false);
      return;
    }
    setBusy(false);
    onEnterLiveRoom(conn, joined);
  };

  const handleAddBot = async () => {
    if (!waitingConn) return;
    soundEngine.playClick();
    const updated = await waitingConn.addBotOpponent();
    if (updated) {
      onEnterLiveRoom(waitingConn, updated);
    }
  };

  const handleCancelWaiting = () => {
    soundEngine.playClick();
    waitingConn?.disconnect();
    setWaitingConn(null);
    setWaitingRoom(null);
  };

  const handleCopyRoomCode = async () => {
    if (!waitingRoom) return;
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(waitingRoom.code);
      setStatusMsg(`Codul camerei ${waitingRoom.code} a fost copiat!`);
    } catch {
      setStatusMsg(`Codul camerei este: ${waitingRoom.code}`);
    }
  };

  const handleStartNewAsync = () => {
    soundEngine.playClick();
    onStartAsyncChallenge({
      seed: generateSeed(7),
      creatorName: profile.name,
      targetScore: Math.max(800, profile.asyncBestScore || 1000),
      createdAt: Date.now(),
    });
  };

  const handleAcceptAsync = async () => {
    soundEngine.playClick();
    if (!asyncCodeInput.trim()) {
      setStatusMsg('Introdu codul de provocare din 4 cifre primit de la prieten.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    const parsed = await fetchAsyncChallengeByCode(asyncCodeInput);
    setBusy(false);
    if (!parsed) {
      setStatusMsg('Cod de provocare invalid sau expirat. Verifică cele 4 cifre primite.');
      return;
    }
    onStartAsyncChallenge(parsed);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
      {/* Header */}
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          className="icon-pill-btn"
          onClick={() => {
            handleCancelWaiting();
            onBack();
          }}
          aria-label="Înapoi la meniu"
        >
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <div>
          <h1 style={{ fontSize: '1.45rem' }}>Multiplayer</h1>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            {cloudReady
              ? 'Sincronizare online activă (Firebase Free)'
              : 'Mod local instant (2 tab-uri / Bot) + Provocări cu cod'}
          </div>
        </div>
      </header>

      {/* Mode Switcher Tabs */}
      <div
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
          className={`candy-btn ${tab === 'live' ? 'candy-btn-pink' : 'candy-btn-ghost'}`}
          style={{ padding: '10px 12px', fontSize: '0.92rem' }}
          onClick={() => {
            soundEngine.playClick();
            setTab('live');
            setStatusMsg(null);
          }}
        >
          <Swords size={17} aria-hidden="true" />
          Cameră 1v1 Live
        </button>
        <button
          type="button"
          className={`candy-btn ${tab === 'async' ? 'candy-btn-blue' : 'candy-btn-ghost'}`}
          style={{ padding: '10px 12px', fontSize: '0.92rem' }}
          onClick={() => {
            soundEngine.playClick();
            setTab('async');
            setStatusMsg(null);
          }}
        >
          <Link2 size={17} aria-hidden="true" />
          Provocare Asincronă
        </button>
      </div>

      {/* TAB 1: Real-Time 1v1 Rooms */}
      {tab === 'live' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {waitingRoom ? (
            <div className="candy-card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                Trimite acest cod din 4 cifre prietenului tău:
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  alignSelf: 'center',
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.1)',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  color: '#FFE259',
                }}
              >
                {waitingRoom.matchType === 'timed' ? (
                  <>
                    <Clock size={14} aria-hidden="true" />
                    Mod: Contra-Cronometru (2 min)
                  </>
                ) : (
                  <>
                    <Shield size={14} aria-hidden="true" />
                    Mod: Ultimul Supraviețuitor
                  </>
                )}
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '2.6rem',
                  letterSpacing: '0.2em',
                  color: '#FFE259',
                  fontWeight: 700,
                }}
              >
                {waitingRoom.code}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="candy-btn candy-btn-ghost"
                  style={{ flex: 1 }}
                  onClick={handleCopyRoomCode}
                >
                  <Copy size={17} aria-hidden="true" />
                  Copiază Codul
                </button>
              </div>

              <div style={{ fontSize: '0.86rem', color: '#7DD3FC', fontWeight: 700 }}>
                ⏳ Se așteaptă al doilea jucător...
              </div>

              <button
                type="button"
                className="candy-btn candy-btn-green"
                onClick={handleAddBot}
              >
                <Bot size={19} aria-hidden="true" />
                Joacă acum cu Botul Cofetar
              </button>

              <button
                type="button"
                className="candy-btn candy-btn-ghost"
                style={{ fontSize: '0.88rem' }}
                onClick={handleCancelWaiting}
              >
                Anulează Camera
              </button>
            </div>
          ) : (
            <>
              <div className="candy-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
                  <Users size={19} color="#FF85B3" aria-hidden="true" />
                  <span>Creează o Cameră Nouă (Cod 4 cifre)</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                  Alege modul de duel, apoi primești un cod din 4 cifre. Amândoi jucătorii primesc
                  aceleași piese și pot trimite capcane live!
                </p>

                {/* Match Type Selector */}
                <div
                  role="radiogroup"
                  aria-label="Mod de joc 1v1"
                  style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={matchType === 'survivor'}
                    onClick={() => {
                      soundEngine.playClick();
                      setMatchType('survivor');
                    }}
                    style={{
                      padding: '10px 10px',
                      borderRadius: 16,
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      background:
                        matchType === 'survivor'
                          ? 'rgba(255, 106, 163, 0.25)'
                          : 'rgba(255, 255, 255, 0.06)',
                      border:
                        matchType === 'survivor'
                          ? '2px solid #FF85B3'
                          : '1.5px solid rgba(255, 255, 255, 0.14)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: '0.85rem' }}>
                      <Shield size={15} color="#FF85B3" aria-hidden="true" />
                      Ultimul Supraviețuitor
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Câștigă cine rezistă mai mult pe tablă
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={matchType === 'timed'}
                    onClick={() => {
                      soundEngine.playClick();
                      setMatchType('timed');
                    }}
                    style={{
                      padding: '10px 10px',
                      borderRadius: 16,
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      background:
                        matchType === 'timed'
                          ? 'rgba(56, 189, 248, 0.25)'
                          : 'rgba(255, 255, 255, 0.06)',
                      border:
                        matchType === 'timed'
                          ? '2px solid #38BDF8'
                          : '1.5px solid rgba(255, 255, 255, 0.14)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: '0.85rem' }}>
                      <Clock size={15} color="#7DD3FC" aria-hidden="true" />
                      Contra-Cronometru
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      2 minute — câștigă scorul cel mai mare
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  className="candy-btn candy-btn-pink"
                  disabled={busy}
                  onClick={handleCreateRoom}
                >
                  <Sparkles size={19} aria-hidden="true" />
                  Creează Cameră 1v1
                </button>
              </div>

              <div className="candy-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label htmlFor="room-code-input" style={{ fontWeight: 800 }}>
                  Intră într-o Cameră Existentă
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="room-code-input"
                    className="candy-input"
                    inputMode="numeric"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Ex: 4821"
                    style={{ textAlign: 'center', letterSpacing: '0.2em', fontSize: '1.2rem' }}
                  />
                  <button
                    type="button"
                    className="candy-btn candy-btn-green"
                    disabled={busy}
                    onClick={handleJoinRoom}
                    style={{ flexShrink: 0 }}
                  >
                    <Play size={18} fill="#fff" aria-hidden="true" />
                    Intră
                  </button>
                </div>
              </div>

              {/* Traps Legend */}
              <div className="candy-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#FFE259' }}>
                  ⚡ Capcane Interactive 1v1
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Sparge 2+ linii deodată sau fă o Explozie de Culoare pentru a încărca o capcană:
                </div>
                {Object.entries(TRAP_INFO_RO).map(([key, info]) => (
                  <div
                    key={key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '7px 10px',
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.06)',
                      fontSize: '0.83rem',
                    }}
                  >
                    <span style={{ fontSize: '1.3rem' }}>{info.emoji}</span>
                    <div>
                      <div style={{ fontWeight: 800 }}>{info.name}</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.77rem' }}>{info.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: Asynchronous Score Challenges */}
      {tab === 'async' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="candy-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: '1.1rem' }}>Pornește o Provocare cu Seed</h2>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              Joacă o rundă pe o secvență fixă de piese, apoi trimite scorul și codul din 4 cifre
              pe WhatsApp ca prietenul tău să joace pe exact aceeași tablă și aceleași piese!
            </p>
            <button
              type="button"
              className="candy-btn candy-btn-gold"
              onClick={handleStartNewAsync}
            >
              <Play size={18} aria-hidden="true" />
              Pornește Provocare Nouă
            </button>
          </div>

          <div className="candy-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label htmlFor="async-code-input" style={{ fontWeight: 800 }}>
              Ai primit un Cod de Provocare (4 cifre)?
            </label>
            <input
              id="async-code-input"
              className="candy-input"
              inputMode="numeric"
              value={asyncCodeInput}
              onChange={(e) => setAsyncCodeInput(e.target.value)}
              placeholder="Ex: 4829"
              style={{ textAlign: 'center', fontSize: '1.25rem', letterSpacing: '0.2em', fontWeight: 900 }}
            />
            <button
              type="button"
              className="candy-btn candy-btn-blue"
              disabled={busy}
              onClick={handleAcceptAsync}
            >
              <Swords size={18} aria-hidden="true" />
              {busy ? 'Se caută provocarea...' : 'Acceptă Provocarea!'}
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="candy-card"
          style={{
            padding: '10px 14px',
            borderColor: 'rgba(255, 212, 59, 0.5)',
            color: '#FFE259',
            fontWeight: 700,
            fontSize: '0.88rem',
          }}
        >
          {statusMsg}
        </div>
      )}
    </div>
  );
};
