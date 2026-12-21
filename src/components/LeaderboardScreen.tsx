import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Crown, RefreshCw, Sparkles, Swords, Trophy } from 'lucide-react';
import { PlayerProfile } from '../types/game';
import {
  LeaderboardEntry,
  fetchLeaderboard,
  formatRomanianDate,
  getTodayDateKey,
  submitLeaderboardEntry,
} from '../services/leaderboard';
import { soundEngine } from '../engine/sound';

interface LeaderboardScreenProps {
  profile: PlayerProfile;
  onBack: () => void;
}

type BoardTab = 'classic' | 'match3' | 'wins' | 'daily';

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({ profile, onBack }) => {
  const [tab, setTab] = useState<BoardTab>('classic');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(false);
  const [needsRulesUpdate, setNeedsRulesUpdate] = useState(false);

  const today = getTodayDateKey();

  const loadData = useCallback(async () => {
    setLoading(true);
    await submitLeaderboardEntry(profile);
    const res = await fetchLeaderboard(profile);
    setEntries(res.entries);
    setOnline(res.online);
    setNeedsRulesUpdate(Boolean(res.needsRulesUpdate));
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sortedTop = useMemo(() => {
    const copy = [...entries];
    if (tab === 'classic') {
      copy.sort((a, b) => b.highScoreClassic - a.highScoreClassic);
    } else if (tab === 'match3') {
      copy.sort(
        (a, b) =>
          (b.match3Score ?? 0) - (a.match3Score ?? 0) ||
          (b.match3Stars ?? 0) - (a.match3Stars ?? 0)
      );
    } else if (tab === 'wins') {
      copy.sort((a, b) => b.multiplayerWins - a.multiplayerWins || b.highScoreClassic - a.highScoreClassic);
    } else {
      copy.sort((a, b) => {
        const aDaily = a.dailyDate === today ? a.dailyScore : 0;
        const bDaily = b.dailyDate === today ? b.dailyScore : 0;
        return bDaily - aDaily;
      });
    }
    return copy.slice(0, 10);
  }, [entries, tab, today]);

  const getValueForTab = (entry: LeaderboardEntry) => {
    if (tab === 'classic') return `${entry.highScoreClassic} pct`;
    if (tab === 'match3') return `${entry.match3Score ?? 0} pct`;
    if (tab === 'wins') return `${entry.multiplayerWins} victorii`;
    const sc = entry.dailyDate === today ? entry.dailyScore : 0;
    return `${sc} pct`;
  };

  const medalForRank = (idx: number) => {
    if (idx === 0) return '🥇';
    if (idx === 1) return '🥈';
    if (idx === 2) return '🥉';
    return `#${idx + 1}`;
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
          <h1 style={{ fontSize: '1.45rem' }}>Clasament Global</h1>
          <div style={{ fontSize: '0.8rem', color: online ? '#4ADE80' : 'var(--text-muted)', fontWeight: 700 }}>
            {online ? 'Live prin Firebase (Top 10)' : 'Mod Local (scorul tău)'}
          </div>
        </div>

        <button
          type="button"
          className="icon-pill-btn"
          onClick={() => {
            soundEngine.playClick();
            loadData();
          }}
          aria-label="Reîncarcă clasamentul"
        >
          <RefreshCw size={19} aria-hidden="true" />
        </button>
      </header>

      {/* Category Tabs (2x2 for crisp readability on iPhone) */}
      <div
        role="tablist"
        aria-label="Categorii clasament"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: 6,
          padding: 5,
          borderRadius: 18,
          background: 'rgba(255, 255, 255, 0.08)',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'classic'}
          className={`candy-btn ${tab === 'classic' ? 'candy-btn-gold' : 'candy-btn-ghost'}`}
          style={{ padding: '9px 8px', fontSize: '0.84rem' }}
          onClick={() => {
            soundEngine.playClick();
            setTab('classic');
          }}
        >
          <Crown size={15} aria-hidden="true" />
          Clasic
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'match3'}
          className={`candy-btn ${tab === 'match3' ? 'candy-btn-purple' : 'candy-btn-ghost'}`}
          style={{
            padding: '9px 8px',
            fontSize: '0.84rem',
            ...(tab === 'match3'
              ? { background: 'linear-gradient(180deg, #FFB84D 0%, #F97316 100%)', color: '#fff' }
              : {}),
          }}
          onClick={() => {
            soundEngine.playClick();
            setTab('match3');
          }}
        >
          <Sparkles size={15} aria-hidden="true" />
          Candy Swap
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wins'}
          className={`candy-btn ${tab === 'wins' ? 'candy-btn-pink' : 'candy-btn-ghost'}`}
          style={{ padding: '9px 8px', fontSize: '0.84rem' }}
          onClick={() => {
            soundEngine.playClick();
            setTab('wins');
          }}
        >
          <Swords size={15} aria-hidden="true" />
          1v1 Live
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'daily'}
          className={`candy-btn ${tab === 'daily' ? 'candy-btn-blue' : 'candy-btn-ghost'}`}
          style={{ padding: '9px 8px', fontSize: '0.84rem' }}
          onClick={() => {
            soundEngine.playClick();
            setTab('daily');
          }}
        >
          <Calendar size={15} aria-hidden="true" />
          Zilnic
        </button>
      </div>

      {tab === 'match3' && (
        <div
          style={{
            textAlign: 'center',
            fontSize: '0.82rem',
            color: '#FFE259',
            fontWeight: 800,
          }}
        >
          🍬 Top 10 Candy Swap — Scor total &amp; Stele (20 Nivele)
        </div>
      )}

      {tab === 'daily' && (
        <div
          style={{
            textAlign: 'center',
            fontSize: '0.82rem',
            color: '#7DD3FC',
            fontWeight: 800,
          }}
        >
          📅 Clasamentul Zilei — {formatRomanianDate(today)}
        </div>
      )}

      {needsRulesUpdate && (
        <div
          className="candy-card"
          style={{
            padding: '10px 14px',
            borderColor: 'rgba(255, 212, 59, 0.5)',
            fontSize: '0.8rem',
            color: '#FFF3B0',
          }}
        >
          ⚠️ Pentru clasamentul global live, publică noile reguli din <code>database.rules.json</code>{' '}
          în Firebase Console → Realtime Database → Rules.
        </div>
      )}

      {/* Top 10 List */}
      {loading ? (
        <div className="candy-card" style={{ textAlign: 'center', padding: 28 }}>
          Se încarcă clasamentul...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 16 }}>
          {sortedTop.map((entry, idx) => {
            const isMe = entry.recoveryCode === profile.recoveryCode;
            return (
              <div
                key={entry.recoveryCode}
                className="candy-card"
                style={{
                  padding: '12px 14px',
                  borderRadius: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  borderColor: isMe
                    ? 'rgba(255, 212, 59, 0.8)'
                    : idx < 3
                      ? 'rgba(255, 255, 255, 0.24)'
                      : 'rgba(255, 255, 255, 0.12)',
                  background: isMe ? 'rgba(255, 212, 59, 0.14)' : undefined,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                      fontSize: idx < 3 ? '1.35rem' : '0.9rem',
                      background: 'rgba(255, 255, 255, 0.1)',
                      flexShrink: 0,
                    }}
                  >
                    {medalForRank(idx)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: '0.96rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {entry.name} {isMe ? '(Tu)' : ''}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {tab === 'match3'
                        ? `🍬 ⭐ ${entry.match3Stars ?? 0}/60 stele Candy Swap`
                        : `⭐ ${entry.totalStars} stele • 🔥 ${entry.dailyStreak} zile`}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: '1.05rem',
                    color: idx === 0 ? '#FFE259' : '#7DD3FC',
                    flexShrink: 0,
                  }}
                >
                  {getValueForTab(entry)}
                </div>
              </div>
            );
          })}

          {sortedTop.length === 0 && (
            <div className="candy-card" style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
              <Trophy size={28} style={{ marginBottom: 6 }} />
              <div>Încă nu există scoruri înregistrate. Fii primul din clasament!</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
