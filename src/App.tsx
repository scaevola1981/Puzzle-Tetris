import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AsyncChallengeData,
  CampaignLevel,
  GameMode,
  MultiplayerRoomState,
  PlayerProfile,
} from './types/game';
import { loadClassicSave, loadProfile, saveProfile } from './services/storage';
import {
  RoomConnection,
  decodeAsyncChallenge,
  getChallengeCodeFromUrl,
} from './services/multiplayer';
import { soundEngine } from './engine/sound';
import { musicEngine } from './engine/music';
import { voiceEngine } from './engine/voice';
import { AchievementDef, BOOSTER_EMOJI, evaluateNewAchievements } from './engine/achievements';
import { APP_VERSION, RemoteVersionInfo } from './version';
import { HomeScreen } from './components/HomeScreen';
import { CampaignMap } from './components/CampaignMap';
import { MultiplayerHub } from './components/MultiplayerHub';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { GameScreen } from './components/GameScreen';
import { Match3Screen } from './components/Match3Screen';
import { ProfileModal } from './components/ProfileModal';
import { AudioMixerModal } from './components/AudioMixerModal';
import { UpdateModal } from './components/UpdateModal';

const VERSION_DECISION_KEY = 'bomboane_bloc_version_decision_v1';

interface VersionDecision {
  version: string;
  action: 'accepted' | 'rejected';
}

function readVersionDecision(): VersionDecision | null {
  try {
    const raw = localStorage.getItem(VERSION_DECISION_KEY);
    return raw ? (JSON.parse(raw) as VersionDecision) : null;
  } catch {
    return null;
  }
}

function writeVersionDecision(decision: VersionDecision) {
  try {
    localStorage.setItem(VERSION_DECISION_KEY, JSON.stringify(decision));
  } catch {
    // ignore
  }
}

type Screen = 'home' | 'campaign' | 'multiplayer' | 'leaderboard' | 'game' | 'match3';

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile>(() => {
    const p = loadProfile();
    soundEngine.setVolume(p.soundEnabled ? p.sfxVolume : 0);
    musicEngine.setVolume(p.musicEnabled ? p.musicVolume : 0);
    voiceEngine.setEnabled(p.voiceEnabled);
    return p;
  });

  const [screen, setScreen] = useState<Screen>('home');
  const [gameMode, setGameMode] = useState<GameMode>('classic');
  const [resumeClassic, setResumeClassic] = useState(false);

  // Campaign state loaded dynamically from /ghicitori.json
  const [levels, setLevels] = useState<CampaignLevel[]>([]);
  const [levelsLoading, setLevelsLoading] = useState(true);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  const [activeLevel, setActiveLevel] = useState<CampaignLevel | null>(null);

  // Multiplayer states
  const myPlayerId = useMemo(() => `player_${profile.recoveryCode}`, [profile.recoveryCode]);
  const [asyncChallenge, setAsyncChallenge] = useState<AsyncChallengeData | null>(null);
  const [roomConn, setRoomConn] = useState<RoomConnection | null>(null);
  const [roomState, setRoomState] = useState<MultiplayerRoomState | null>(null);

  // Profile, Audio Mixer & Update Notification modals + Achievement Toast
  const [profileOpen, setProfileOpen] = useState(false);
  const [audioMixerOpen, setAudioMixerOpen] = useState(false);
  const [achievementToast, setAchievementToast] = useState<AchievementDef | null>(null);
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [isNewUpdateAvailable, setIsNewUpdateAvailable] = useState(false);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const waitingSwRef = useRef<ServiceWorker | null>(null);

  // Apply selected visual theme to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', profile.theme || 'mov_regal');
  }, [profile.theme]);

  // Unlock iOS Safari Web Audio, Music & Speech Synthesis on first user touch/pointer gesture
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      musicEngine.unlockAndStart();
      voiceEngine.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  // Load external public/ghicitori.json
  useEffect(() => {
    let mounted = true;
    fetch(`${import.meta.env.BASE_URL}ghicitori.json`)
      .then((res) => {
        if (!res.ok) throw new Error('Nu am putut încărca ghicitori.json');
        return res.json();
      })
      .then((data: CampaignLevel[]) => {
        if (!mounted) return;
        setLevels(Array.isArray(data) ? data : []);
        setLevelsLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setLevelsError('Nu am putut încărca nivelurile din campanie. Reîncearcă.');
        setLevelsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Clean temporary ?v= cache-buster query param after an accepted update
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('v')) {
      params.delete('v');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (nextSearch ? `?${nextSearch}` : '')
      );
    }
  }, []);

  // Check URL for shared Asynchronous Challenge (?provocare=BB-...)
  useEffect(() => {
    const code = getChallengeCodeFromUrl();
    if (!code) return;
    const decoded = decodeAsyncChallenge(code);
    if (decoded) {
      setAsyncChallenge(decoded);
      setGameMode('async_challenge');
      setScreen('game');
      // Clean query string without reloading
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const checkRemoteVersion = useCallback(async (forceOpen = false): Promise<'update' | 'up-to-date' | 'offline'> => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return 'offline';
      const remote = (await res.json()) as RemoteVersionInfo;
      if (!remote?.version) return 'offline';

      const decision = readVersionDecision();
      const alreadyDecidedThisVersion = Boolean(decision && decision.version === remote.version);
      const hasNewer = remote.version !== APP_VERSION || waitingSwRef.current !== null;

      if (hasNewer) {
        setUpdateInfo(remote);
        setIsNewUpdateAvailable(true);
        if (forceOpen || !alreadyDecidedThisVersion) {
          setUpdateModalOpen(true);
        }
        return 'update';
      }

      setIsNewUpdateAvailable(false);
      if (decision && decision.version !== APP_VERSION && !alreadyDecidedThisVersion) {
        // Returning player who just landed on the new version -> show What's New once
        setUpdateInfo(remote);
        setUpdateModalOpen(true);
      } else if (!decision) {
        // Brand-new player on latest version: mark current version as seen so they get notified on future updates
        writeVersionDecision({ version: APP_VERSION, action: 'accepted' });
      }
      return 'up-to-date';
    } catch {
      // Offline — skip update check silently
      return 'offline';
    }
  }, []);

  // Register Service Worker & check for updates with explicit Accept / Reject modal per player
  useEffect(() => {
    checkRemoteVersion(false);

    const onVisibility = () => {
      if (!document.hidden) {
        checkRemoteVersion(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let swCleanup: (() => void) | undefined;
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .then((reg) => {
          if (reg.waiting) {
            waitingSwRef.current = reg.waiting;
            checkRemoteVersion(false);
          }
          const onUpdateFound = () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                waitingSwRef.current = installing;
                checkRemoteVersion(false);
              }
            });
          };
          reg.addEventListener('updatefound', onUpdateFound);
          reg.update().catch(() => {});
          swCleanup = () => reg.removeEventListener('updatefound', onUpdateFound);
        })
        .catch(() => {});
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      swCleanup?.();
    };
  }, [checkRemoteVersion]);

  const handleOpenPendingUpdate = useCallback(() => {
    soundEngine.playClick();
    if (updateInfo) {
      setUpdateModalOpen(true);
    } else {
      checkRemoteVersion(true);
    }
  }, [updateInfo, checkRemoteVersion]);

  const handleManualCheckUpdate = useCallback(async () => {
    soundEngine.playClick();
    return checkRemoteVersion(true);
  }, [checkRemoteVersion]);

  const handleAcceptUpdate = useCallback(async () => {
    soundEngine.playClick();
    if (!updateInfo) {
      setUpdateModalOpen(false);
      return;
    }

    writeVersionDecision({ version: updateInfo.version, action: 'accepted' });

    if (!isNewUpdateAvailable) {
      setUpdateModalOpen(false);
      return;
    }

    setApplyingUpdate(true);

    const targetUrl = `${window.location.pathname}?v=${encodeURIComponent(updateInfo.version)}`;

    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // Fall through to clean cache-busted reload
    }
    window.location.replace(targetUrl);
  }, [updateInfo, isNewUpdateAvailable]);

  const handleRejectUpdate = useCallback(() => {
    soundEngine.playClick();
    if (updateInfo) {
      writeVersionDecision({ version: updateInfo.version, action: 'rejected' });
    }
    setUpdateModalOpen(false);
  }, [updateInfo]);

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const candidate = updater(prev);
      const { nextUnlocked, newlyEarned } = evaluateNewAchievements(candidate);
      let next: PlayerProfile = candidate;
      if (newlyEarned.length > 0) {
        const updatedBoosters = { ...candidate.boosters };
        for (const ach of newlyEarned) {
          updatedBoosters[ach.rewardBooster] = (updatedBoosters[ach.rewardBooster] ?? 0) + 1;
        }
        next = {
          ...candidate,
          unlockedAchievements: nextUnlocked,
          boosters: updatedBoosters,
        };
        const badge = newlyEarned[0];
        setAchievementToast(badge);
        window.setTimeout(() => {
          setAchievementToast((curr) => (curr?.id === badge.id ? null : curr));
        }, 3800);
      }
      saveProfile(next);
      soundEngine.setVolume(next.soundEnabled ? next.sfxVolume : 0);
      musicEngine.setVolume(next.musicEnabled ? next.musicVolume : 0);
      voiceEngine.setEnabled(next.voiceEnabled);
      return next;
    });
  }, []);

  const handleOpenAudioMixer = useCallback(() => {
    soundEngine.unlock();
    musicEngine.unlockAndStart();
    soundEngine.playClick();
    setAudioMixerOpen(true);
  }, []);

  const handleChangeSfxVolume = useCallback(
    (vol: number) => {
      updateProfile((prev) => ({
        ...prev,
        sfxVolume: vol,
        soundEnabled: vol > 0,
      }));
    },
    [updateProfile]
  );

  const handleChangeMusicVolume = useCallback(
    (vol: number) => {
      updateProfile((prev) => ({
        ...prev,
        musicVolume: vol,
        musicEnabled: vol > 0,
      }));
    },
    [updateProfile]
  );

  const handleMuteAllToggle = useCallback(() => {
    soundEngine.unlock();
    musicEngine.unlockAndStart();
    updateProfile((prev) => {
      const currentlyMuted =
        (!prev.soundEnabled || prev.sfxVolume === 0) &&
        (!prev.musicEnabled || prev.musicVolume === 0);
      if (currentlyMuted) {
        return {
          ...prev,
          soundEnabled: true,
          musicEnabled: true,
          sfxVolume: prev.sfxVolume > 0 ? prev.sfxVolume : 80,
          musicVolume: prev.musicVolume > 0 ? prev.musicVolume : 25,
        };
      }
      return {
        ...prev,
        soundEnabled: false,
        musicEnabled: false,
      };
    });
  }, [updateProfile]);

  const handleToggleMusic = useCallback(() => {
    soundEngine.unlock();
    musicEngine.unlockAndStart();
    updateProfile((prev) => {
      const nextMusic = !prev.musicEnabled;
      musicEngine.setEnabled(nextMusic);
      soundEngine.playClick();
      return { ...prev, musicEnabled: nextMusic };
    });
  }, [updateProfile]);

  const handleToggleVoice = useCallback(() => {
    soundEngine.unlock();
    voiceEngine.unlock();
    updateProfile((prev) => {
      const nextVoice = !prev.voiceEnabled;
      voiceEngine.setEnabled(nextVoice);
      soundEngine.playClick();
      if (nextVoice) {
        voiceEngine.speak('combo', { force: true });
      }
      return { ...prev, voiceEnabled: nextVoice };
    });
  }, [updateProfile]);

  const handleStartClassic = (resume: boolean) => {
    setResumeClassic(resume);
    setGameMode('classic');
    setScreen('game');
  };

  const handleStartCampaignLevel = (level: CampaignLevel) => {
    setActiveLevel(level);
    setGameMode('campaign');
    setScreen('game');
  };

  const isChapter1Complete = useMemo(() => {
    if (import.meta.env.DEV) return true;
    const ch1 = levels.filter((l) => (l.capitol ?? (l.nivel <= 20 ? 1 : 2)) === 1);
    return ch1.length >= 20 && ch1.every((l) => (profile.campaignProgress[l.nivel]?.stars ?? 0) > 0);
  }, [levels, profile.campaignProgress]);

  const handleNextCampaignLevel = () => {
    if (!activeLevel) return;
    const next = levels.find((l) => l.nivel === activeLevel.nivel + 1);
    if (!next) {
      setScreen('campaign');
      return;
    }
    const nextChapter = next.capitol ?? (next.nivel <= 20 ? 1 : 2);
    if (nextChapter === 2 && !isChapter1Complete) {
      setScreen('campaign');
      return;
    }
    setActiveLevel(next);
  };

  const handleStartAsyncChallenge = (challenge: AsyncChallengeData) => {
    setAsyncChallenge(challenge);
    setGameMode('async_challenge');
    setScreen('game');
  };

  const handleEnterLiveRoom = (conn: RoomConnection, room: MultiplayerRoomState) => {
    conn.setOnUpdate(setRoomState);
    setRoomConn(conn);
    setRoomState(room);
    setGameMode('multiplayer_1v1');
    setScreen('game');
  };

  const handleExitGame = () => {
    if (roomConn) {
      roomConn.disconnect();
      setRoomConn(null);
      setRoomState(null);
    }
    if (gameMode === 'campaign') {
      setScreen('campaign');
    } else if (gameMode === 'multiplayer_1v1' || gameMode === 'async_challenge') {
      setScreen('multiplayer');
    } else {
      setScreen('home');
    }
  };

  const hasClassicSave = screen === 'home' && loadClassicSave() !== null;
  const nextCampaignCandidate = activeLevel
    ? levels.find((l) => l.nivel === activeLevel.nivel + 1)
    : undefined;
  const hasNextLevel = Boolean(
    nextCampaignCandidate &&
      ((nextCampaignCandidate.capitol ?? (nextCampaignCandidate.nivel <= 20 ? 1 : 2)) === 1 ||
        isChapter1Complete)
  );
  const pendingUpdateVersion = isNewUpdateAvailable && updateInfo ? updateInfo.version : null;

  return (
    <main className={`app-shell ${screen === 'game' || screen === 'match3' ? 'gameplay-locked' : ''}`}>
      {screen === 'home' && (
        <HomeScreen
          profile={profile}
          totalLevels={levels.length || 20}
          hasClassicSave={hasClassicSave}
          pendingUpdateVersion={pendingUpdateVersion}
          onOpenUpdateModal={handleOpenPendingUpdate}
          onOpenCampaign={() => setScreen('campaign')}
          onStartClassic={handleStartClassic}
          onStartMatch3={() => setScreen('match3')}
          onStartDaily={() => {
            setGameMode('daily_challenge');
            setScreen('game');
          }}
          onOpenLeaderboard={() => setScreen('leaderboard')}
          onOpenMultiplayer={() => setScreen('multiplayer')}
          onOpenProfile={() => setProfileOpen(true)}
          onToggleSound={handleOpenAudioMixer}
          onToggleMusic={handleToggleMusic}
          onToggleVoice={handleToggleVoice}
        />
      )}

      {screen === 'leaderboard' && (
        <LeaderboardScreen profile={profile} onBack={() => setScreen('home')} />
      )}

      {screen === 'campaign' && (
        <CampaignMap
          levels={levels}
          loading={levelsLoading}
          error={levelsError}
          profile={profile}
          onBack={() => setScreen('home')}
          onStartLevel={handleStartCampaignLevel}
        />
      )}

      {screen === 'multiplayer' && (
        <MultiplayerHub
          profile={profile}
          myPlayerId={myPlayerId}
          onBack={() => setScreen('home')}
          onStartAsyncChallenge={handleStartAsyncChallenge}
          onEnterLiveRoom={handleEnterLiveRoom}
        />
      )}

      {screen === 'match3' && (
        <Match3Screen
          profile={profile}
          onExit={() => setScreen('home')}
          onToggleSound={handleOpenAudioMixer}
        />
      )}

      {screen === 'game' && (
        <GameScreen
          mode={gameMode}
          profile={profile}
          campaignLevel={activeLevel}
          hasNextLevel={hasNextLevel}
          resumeClassic={resumeClassic}
          asyncChallenge={asyncChallenge}
          roomConnection={roomConn}
          roomState={roomState}
          myPlayerId={myPlayerId}
          onExit={handleExitGame}
          onNextLevel={handleNextCampaignLevel}
          onToggleSound={handleOpenAudioMixer}
          onUpdateProfile={updateProfile}
        />
      )}

      <AudioMixerModal
        open={audioMixerOpen}
        profile={profile}
        onClose={() => setAudioMixerOpen(false)}
        onChangeSfxVolume={handleChangeSfxVolume}
        onChangeMusicVolume={handleChangeMusicVolume}
        onToggleVoice={handleToggleVoice}
        onMuteAllToggle={handleMuteAllToggle}
      />

      {achievementToast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 'max(14px, env(safe-area-inset-top, 14px))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1000,
            padding: '10px 18px',
            borderRadius: 999,
            background: 'linear-gradient(135deg, #FFE259 0%, #FF6AA3 100%)',
            color: '#210738',
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '0.9rem',
            boxShadow: '0 10px 28px rgba(0,0,0,0.5)',
            whiteSpace: 'nowrap',
            border: '2px solid #fff',
          }}
        >
          🏅 {achievementToast.emoji} {achievementToast.title}! (+1 {BOOSTER_EMOJI[achievementToast.rewardBooster]})
        </div>
      )}

      <ProfileModal
        open={profileOpen}
        profile={profile}
        pendingUpdateVersion={pendingUpdateVersion}
        onOpenUpdateModal={() => {
          setProfileOpen(false);
          handleOpenPendingUpdate();
        }}
        onCheckForUpdates={handleManualCheckUpdate}
        onClose={() => setProfileOpen(false)}
        onUpdateProfile={(next) => {
          saveProfile(next);
          soundEngine.setEnabled(next.soundEnabled);
          musicEngine.setEnabled(next.musicEnabled);
          voiceEngine.setEnabled(next.voiceEnabled);
          setProfile(next);
        }}
      />

      <UpdateModal
        open={updateModalOpen}
        info={updateInfo}
        currentVersion={APP_VERSION}
        isNewUpdateAvailable={isNewUpdateAvailable}
        applying={applyingUpdate}
        onAccept={handleAcceptUpdate}
        onReject={handleRejectUpdate}
      />
    </main>
  );
};

export default App;
