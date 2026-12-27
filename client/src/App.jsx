import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellOff,
  Bot,
  LogIn,
  LogOut,
  MessageSquare,
  Radio,
  Target,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  apiRequest,
  getSavedAuth,
  loadOfflineMatchSnapshot,
  saveAuth,
  saveOfflineMatchSnapshot,
} from './utils/api.js';
import { useMatchSocket } from './hooks/useMatchSocket.js';
import { FullScorecardView, MatchPulseRail, Scoreboard } from './components/Scoreboard.jsx';
import { CurrentOverCard } from './components/CurrentOverCard.jsx';
import { OverChart } from './components/OverChart.jsx';
import { BallFeed } from './components/BallFeed.jsx';
import { PredictionsPanel } from './components/PredictionsPanel.jsx';
import { FanChat } from './components/FanChat.jsx';
import { AskMatch } from './components/AskMatch.jsx';
import { AdminControls } from './components/AdminControls.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { MatchSelector } from './components/MatchSelector.jsx';
import { CelebrationOverlay } from './components/CelebrationOverlay.jsx';

const TABS = [
  { id: 'feed', label: 'Feed', icon: Radio },
  { id: 'predict', label: 'Predict', icon: Target },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Bot },
];

function KrikbuzzCrestLogo() {
  return (
    <svg
      className="brand-logo-svg"
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kbCrest" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4338ca" />
          <stop offset="100%" stopColor="#312e81" />
        </linearGradient>
        <linearGradient id="kbBall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="100%" stopColor="#e11d48" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="30" fill="url(#kbCrest)" />
      <path d="M40 34v58M60 34v58M80 34v58" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" />
      <path d="M36 33h21M63 33h21" stroke="#fde047" strokeWidth="6" strokeLinecap="round" />
      <circle cx="88" cy="82" r="22" fill="url(#kbBall)" stroke="#ffffff" strokeWidth="5" />
      <path
        d="M75 72c8 7 15 14 22 23"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeDasharray="4 4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export default function App() {
  const [auth, setAuth] = useState(() => getSavedAuth());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('kb_active_tab') || 'feed');
  const [desktopSideTab, setDesktopSideTab] = useState(
    () => sessionStorage.getItem('kb_side_tab') || 'predict'
  );
  const [scoreboardView, setScoreboardView] = useState(
    () => sessionStorage.getItem('kb_sb_view') || 'live'
  );

  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState(() => sessionStorage.getItem('kb_match_id') || 'demo');
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offlineCachedAt, setOfflineCachedAt] = useState(null);
  const [wicketToast, setWicketToast] = useState(null);
  const [celebration, setCelebration] = useState(null);
  const celebrationTimerRef = useRef(null);
  const lastCelebratedRef = useRef({ edition: 0, seq: 0 });
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    if (typeof Notification === 'undefined') return false;
    return (
      Notification.permission === 'granted' &&
      localStorage.getItem('krikbuzz_wicket_alerts') !== 'off'
    );
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('kb_active_tab', activeTab);
      sessionStorage.setItem('kb_side_tab', desktopSideTab);
      sessionStorage.setItem('kb_sb_view', scoreboardView);
      sessionStorage.setItem('kb_match_id', matchId);
    } catch {}
  }, [activeTab, desktopSideTab, scoreboardView, matchId]);

  useEffect(() => {
    lastCelebratedRef.current = { edition: 0, seq: 0 };
    setCelebration(null);
    if (celebrationTimerRef.current) {
      clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
  }, [matchId]);

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current) clearTimeout(celebrationTimerRef.current);
    };
  }, []);

  const initialSeq = useMemo(() => {
    const maxBallSeq = balls.length > 0 ? Math.max(...balls.map((b) => b.seq || 0)) : 0;
    return Math.max(match?.nextSeq || 0, maxBallSeq);
  }, [balls, match?.nextSeq]);

  const loadMatchBundle = useCallback(
    async (targetMatchId, authToken, { silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const [matchesRes, matchRes, ballsRes, lbRes, chatRes] = await Promise.all([
          apiRequest('/api/matches'),
          apiRequest(`/api/matches/${targetMatchId}`),
          apiRequest(`/api/matches/${targetMatchId}/balls?since=0`),
          apiRequest(`/api/matches/${targetMatchId}/leaderboard`),
          apiRequest(`/api/matches/${targetMatchId}/chat`),
        ]);

        const fetchedMatch = matchRes.match;
        const currentEditionBalls = (ballsRes.balls || [])
          .filter((b) => b.edition === fetchedMatch.edition)
          .sort((a, b) => b.seq - a.seq);

        setMatches(matchesRes.matches || [fetchedMatch]);
        setMatch(fetchedMatch);
        setBalls(currentEditionBalls);
        setLeaderboard(lbRes.leaderboard || []);
        setChatMessages(chatRes.messages || []);
        setOfflineCachedAt(null);

        if (
          targetMatchId !== 'demo' &&
          !matchesRes.matches?.some((m) => m.id === targetMatchId)
        ) {
          setMatchId('demo');
        }

        saveOfflineMatchSnapshot(targetMatchId, {
          match: fetchedMatch,
          balls: currentEditionBalls.slice(0, 30),
          leaderboard: lbRes.leaderboard || [],
        });

        if (authToken) {
          const predRes = await apiRequest(`/api/matches/${targetMatchId}/predictions`, {
            token: authToken,
          });
          setPredictions(predRes.predictions || []);
        } else {
          setPredictions([]);
        }
      } catch (err) {
        if (targetMatchId !== 'demo' && err.status === 404) {
          setMatchId('demo');
          return;
        }
        const cached = loadOfflineMatchSnapshot(targetMatchId);
        if (cached) {
          setMatch(cached.match);
          setBalls(cached.balls || []);
          setLeaderboard(cached.leaderboard || []);
          setOfflineCachedAt(cached.cachedAt);
        } else {
          setError(err.message || 'Failed to load match data');
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadMatchBundle(matchId, auth.token, { silent: Boolean(match && match.id === matchId) });
  }, [matchId, auth.token, loadMatchBundle]);

  const refreshMeta = useCallback(async () => {
    try {
      const [matchRes, lbRes] = await Promise.all([
        apiRequest(`/api/matches/${matchId}`),
        apiRequest(`/api/matches/${matchId}/leaderboard`),
      ]);
      setMatch(matchRes.match);
      setLeaderboard(lbRes.leaderboard || []);
      if (auth.token) {
        const predRes = await apiRequest(`/api/matches/${matchId}/predictions`, {
          token: auth.token,
        });
        setPredictions(predRes.predictions || []);
      }
    } catch {
      // Ignore transient refresh failures
    }
  }, [matchId, auth.token]);

  const triggerCelebration = useCallback((ball) => {
    if (!ball || typeof ball.seq !== 'number') return;
    const edition = ball.edition || 1;
    const prev = lastCelebratedRef.current;
    if (edition < prev.edition || (edition === prev.edition && ball.seq <= prev.seq)) return;

    const ballAgeMs = ball.createdAt ? Date.now() - new Date(ball.createdAt).getTime() : 0;
    if (ballAgeMs > 12_000) return;

    let kind = null;
    let subtitle = '';
    let durationMs = 2200;

    if (ball.isWicket) {
      kind = 'wicket';
      subtitle = `${ball.dismissedBatter || ball.batter} (${ball.wicketType || 'out'}) · ${ball.bowler}`;
      durationMs = 2400;
    } else if (ball.batterRuns === 6) {
      kind = 'six';
      subtitle = `${ball.batter} launches a massive SIX off ${ball.bowler}`;
      durationMs = 2500;
    } else if (ball.batterRuns === 4) {
      kind = 'four';
      subtitle = `${ball.batter} cracks a boundary off ${ball.bowler}`;
      durationMs = 1800;
    } else {
      return;
    }

    lastCelebratedRef.current = { edition, seq: ball.seq };
    if (celebrationTimerRef.current) clearTimeout(celebrationTimerRef.current);

    setCelebration({
      id: `${ball.edition || 1}-${ball.seq}-${Date.now()}`,
      kind,
      subtitle,
    });

    celebrationTimerRef.current = setTimeout(() => {
      setCelebration(null);
      celebrationTimerRef.current = null;
    }, durationMs);
  }, []);

  const triggerWicketNotification = useCallback(
    async (ball) => {
      setWicketToast(
        `WICKET! ${ball.dismissedBatter || ball.batter} (${ball.wicketType}) — ${ball.bowler}`
      );
      setTimeout(() => setWicketToast(null), 5000);

      if (!notificationsEnabled || typeof Notification === 'undefined') return;
      if (Notification.permission !== 'granted') return;

      const title = `WICKET! ${ball.scorecardSnapshot?.battingTeam || ''} ${
        ball.scorecardSnapshot?.runs ?? ''
      }/${ball.scorecardSnapshot?.wickets ?? ''}`;
      const body = `${ball.dismissedBatter || ball.batter} out (${ball.wicketType}) off ${
        ball.bowler
      } (${ball.overLabel})`;

      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) {
          await reg.showNotification(title, { body, icon: '/icon.svg', tag: `w-${ball.seq}` });
        } else {
          new Notification(title, { body, icon: '/icon.svg' });
        }
      } catch {
        // Ignore notification errors
      }
    },
    [notificationsEnabled]
  );

  const handleBall = useCallback(
    (ball) => {
      if (match && ball.edition < match.edition) {
        return;
      }
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) return prev;
        const next = [ball, ...prev.filter((b) => b.edition === ball.edition)].sort(
          (a, b) => b.seq - a.seq
        );
        return next.slice(0, 120);
      });

      if (ball.isWicket) {
        triggerWicketNotification(ball);
      }
      triggerCelebration(ball);

      refreshMeta();
    },
    [match, refreshMeta, triggerCelebration, triggerWicketNotification]
  );

  const handleCommentary = useCallback(({ seq, commentary }) => {
    setBalls((prev) =>
      prev.map((b) => (b.seq === seq ? { ...b, commentary, commentaryStatus: 'ready' } : b))
    );
  }, []);

  const handleChat = useCallback((message) => {
    if (!message) return;
    setChatMessages((prev) => {
      const id = message.id || message._id;
      if (prev.some((m) => (m.id || m._id) === id)) return prev;
      return [...prev, message].slice(-80);
    });
  }, []);

  const handleMatchReset = useCallback(() => {
    lastCelebratedRef.current = { edition: 0, seq: 0 };
    setCelebration(null);
    setBalls([]);
    setPredictions([]);
    refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    if (match && balls.length > 0) {
      saveOfflineMatchSnapshot(matchId, {
        match,
        balls: balls.slice(0, 30),
        leaderboard,
      });
    }
  }, [match, balls, leaderboard, matchId]);

  const { status: wsStatus } = useMatchSocket({
    matchId,
    initialSeq,
    enabled: !loading,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onPredictionScored: refreshMeta,
    onInningsSummary: refreshMeta,
    onMatchReset: handleMatchReset,
    onMatchCompleted: refreshMeta,
  });

  const handleToggleNotifications = async () => {
    if (notificationsEnabled) {
      localStorage.setItem('krikbuzz_wicket_alerts', 'off');
      setNotificationsEnabled(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setError('Push/Web Notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      localStorage.setItem('krikbuzz_wicket_alerts', 'on');
      setNotificationsEnabled(true);
    } else {
      setError('Notification permission was declined.');
    }
  };

  const handleAuthenticated = (res) => {
    const nextAuth = { token: res.token, user: res.user };
    saveAuth(nextAuth);
    setAuth(nextAuth);
  };

  const handleLogout = () => {
    saveAuth(null);
    setAuth({ token: null, user: null });
    setPredictions([]);
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to match centre
      </a>

      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <KrikbuzzCrestLogo />
            <div className="brand-copy">
              <div className="brand-title-row">
                <span className="brand-name">Krikbuzz</span>
                <span className="brand-live-tag">Live</span>
              </div>
              <span className="brand-sub hide-xs">Cricket Match Hub</span>
            </div>
            <span className={`ws-pill ws-${wsStatus}`} role="status">
              {wsStatus === 'live' ? <Wifi size={12} /> : <WifiOff size={12} />}
              <span>{wsStatus === 'live' ? 'Synced' : wsStatus}</span>
            </span>
          </div>

          <div className="topbar-actions">
            <MatchSelector matches={matches} value={matchId} onChange={setMatchId} />

            <button
              type="button"
              className={`btn icon-pill ${notificationsEnabled ? 'active-bell' : ''}`}
              onClick={handleToggleNotifications}
              aria-label={notificationsEnabled ? 'Disable wicket alerts' : 'Enable wicket alerts'}
              title="Wicket push notifications"
            >
              {notificationsEnabled ? <Bell size={15} /> : <BellOff size={15} />}
              <span className="hide-xs">Alerts</span>
            </button>

            {auth.user ? (
              <div className="user-pill">
                <span className="user-avatar" aria-hidden="true">
                  {auth.user.name?.[0]?.toUpperCase() || 'F'}
                </span>
                <span>{auth.user.name}</span>
                {auth.user.role === 'admin' && <span className="role-chip">Admin</span>}
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn primary sm"
                onClick={() => setAuthModalOpen(true)}
              >
                <LogIn size={14} />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <CelebrationOverlay event={celebration} />

      {wicketToast && (
        <div className="wicket-toast" role="alert">
          {wicketToast}
        </div>
      )}

      {error && (
        <div className="banner-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="link-btn"
            onClick={() => loadMatchBundle(matchId, auth.token)}
          >
            Retry
          </button>
        </div>
      )}

      <main id="main-content" className="main-container">
        <Scoreboard
          match={match}
          loading={loading}
          offlineCachedAt={offlineCachedAt}
          view={scoreboardView}
          onViewChange={setScoreboardView}
        />

        {scoreboardView === 'live' && match && (
          <CurrentOverCard match={match} balls={balls} />
        )}

        {scoreboardView === 'scorecard' && (
          <>
            <FullScorecardView match={match} />
            <BallFeed balls={balls} loading={loading} collapsible defaultOpen={false} />
          </>
        )}

        {scoreboardView === 'chart' && (
          <section className="card panel" aria-label="Over by over run analytics">
            <div className="panel-header">
              <div className="panel-title">
                <BarChart3 size={17} className="icon-accent" />
                <h2>Over-by-Over Run Analytics</h2>
              </div>
              <span className="count-chip">{match?.oversPerInnings || 10} overs format</span>
            </div>
            <OverChart balls={balls} oversPerInnings={match?.oversPerInnings} />
          </section>
        )}

        {scoreboardView === 'live' && (
          <div className="workspace-3col">
            <aside
              className={`pulse-rail ${activeTab === 'feed' ? 'mobile-visible' : 'mobile-hidden'}`}
              aria-label="Crease and bowling pulse"
            >
              <MatchPulseRail match={match} recentBalls={balls} />
            </aside>

            <section
              className={`center-stage ${activeTab === 'feed' ? 'mobile-visible' : 'mobile-hidden'}`}
            >
              {auth.user?.role === 'admin' && match && (
                <AdminControls
                  match={match}
                  token={auth.token}
                  onUpdated={(updated) => setMatch(updated)}
                />
              )}
              <BallFeed balls={balls} loading={loading} />
            </section>

            <aside className="arena-rail" aria-label="Fan arena">
              <div className="arena-tabs" role="tablist" aria-label="Interactive match tools">
                <button
                  type="button"
                  role="tab"
                  aria-selected={desktopSideTab === 'predict'}
                  className={`side-tab-btn ${desktopSideTab === 'predict' ? 'active' : ''}`}
                  onClick={() => setDesktopSideTab('predict')}
                >
                  <Target size={15} />
                  <span>Predict</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={desktopSideTab === 'chat'}
                  className={`side-tab-btn ${desktopSideTab === 'chat' ? 'active' : ''}`}
                  onClick={() => setDesktopSideTab('chat')}
                >
                  <MessageSquare size={15} />
                  <span>Chat ({chatMessages.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={desktopSideTab === 'ask'}
                  className={`side-tab-btn ${desktopSideTab === 'ask' ? 'active' : ''}`}
                  onClick={() => setDesktopSideTab('ask')}
                >
                  <Bot size={15} />
                  <span>Ask AI</span>
                </button>
              </div>

              <div
                className={`${activeTab === 'predict' ? 'mobile-visible' : 'mobile-hidden'} ${
                  desktopSideTab === 'predict' ? 'desktop-visible' : 'desktop-hidden'
                }`}
              >
                <PredictionsPanel
                  match={match}
                  user={auth.user}
                  token={auth.token}
                  predictions={predictions}
                  leaderboard={leaderboard}
                  onPredictionSubmitted={(pred) => {
                    setPredictions((prev) => [pred, ...prev]);
                    refreshMeta();
                  }}
                  onRequireAuth={() => setAuthModalOpen(true)}
                />
              </div>

              <div
                className={`${activeTab === 'chat' ? 'mobile-visible' : 'mobile-hidden'} ${
                  desktopSideTab === 'chat' ? 'desktop-visible' : 'desktop-hidden'
                }`}
              >
                <FanChat
                  matchId={matchId}
                  user={auth.user}
                  token={auth.token}
                  messages={chatMessages}
                  onRequireAuth={() => setAuthModalOpen(true)}
                />
              </div>

              <div
                className={`${activeTab === 'ask' ? 'mobile-visible' : 'mobile-hidden'} ${
                  desktopSideTab === 'ask' ? 'desktop-visible' : 'desktop-hidden'
                }`}
              >
                <AskMatch matchId={matchId} />
              </div>
            </aside>
          </div>
        )}
      </main>

      {scoreboardView === 'live' && (
        <nav className="mobile-nav" role="tablist" aria-label="Match sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`mobile-nav-btn ${active ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={18} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
