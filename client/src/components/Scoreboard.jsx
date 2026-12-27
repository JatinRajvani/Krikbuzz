import React, { useState } from 'react';
import { BarChart3, ClipboardList, Clock, Flame, Radio, Sparkles, Trophy, Zap } from 'lucide-react';
import { useCountdown } from '../hooks/useCountdown.js';

function BallPill({ ball }) {
  let cls = 'pill-dot';
  let label = String(ball.totalRuns);

  if (ball.isWicket) {
    cls = 'pill-wicket';
    label = 'W';
  } else if (ball.extraType === 'wide') {
    cls = 'pill-extra';
    label = `${ball.totalRuns}wd`;
  } else if (ball.extraType === 'no_ball') {
    cls = 'pill-extra';
    label = `${ball.totalRuns}nb`;
  } else if (ball.batterRuns === 6) {
    cls = 'pill-six';
    label = '6';
  } else if (ball.batterRuns === 4) {
    cls = 'pill-four';
    label = '4';
  }

  return (
    <span className={`ball-pill ${cls}`} title={`${ball.overLabel}: ${ball.commentary || label}`}>
      {label}
    </span>
  );
}

function formatBowlerOvers(legalBalls) {
  return `${Math.floor((legalBalls || 0) / 6)}.${(legalBalls || 0) % 6}`;
}

function calcSR(runs, balls) {
  if (!balls) return '0.0';
  return ((runs * 100) / balls).toFixed(1);
}

function calcEcon(runs, legalBalls) {
  if (!legalBalls) return '0.00';
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function Scoreboard({
  match,
  loading,
  offlineCachedAt,
  view = 'live',
  onViewChange,
}) {
  const [internalView, setInternalView] = useState('live');
  const activeView = onViewChange ? view : internalView;
  const setView = onViewChange || setInternalView;

  const { formatted: nextMatchCountdown } = useCountdown(
    match?.nextMatchEtaMs,
    `${match?.edition}-${match?.nextSeq}-${match?.status}`,
    Boolean(match?.simulatorRunning || match?.status === 'completed')
  );

  if (loading && !match) {
    return (
      <section className="masthead-card skeleton-box" aria-label="Loading scoreboard">
        <div className="skeleton-line wide" />
        <div className="skeleton-line tall" />
        <div className="skeleton-line" />
      </section>
    );
  }

  if (!match) {
    return (
      <section className="masthead-card empty-state">
        <p>Match data unavailable. Waiting for connection...</p>
      </section>
    );
  }

  const sc = match.currentScorecard || match.innings?.[0];
  const inn1 = match.innings?.[0];
  const inn2 = match.innings?.[1];

  const chasePct =
    match.target && sc?.inningsNumber === 2
      ? Math.min(100, Math.round((sc.runs / match.target) * 100))
      : 0;

  const homeBatting = sc?.battingTeam === match.teams?.home?.shortName;
  const awayBatting = sc?.battingTeam === match.teams?.away?.shortName;

  return (
    <section className="masthead-card" aria-label="Live match masthead">
      <div className="masthead-meta-row">
        <div className="match-meta">
          <span className={`status-badge ${match.status}`}>
            {match.status === 'live' ? (
              <>
                <span className="pulse-dot" aria-hidden="true" /> LIVE
              </>
            ) : (
              match.status.toUpperCase()
            )}
          </span>
          <span className="format-chip">{match.format}</span>
          <span className="format-chip">
            Match #{match.edition || 1}
            {match.id === 'demo' ? ` · ${(((match.edition || 1) - 1) % 28) + 1}/28` : ''}
          </span>
          {match.id === 'demo' && (
            <span className="format-chip countdown-chip tabular" title="Countdown to next match">
              <Clock size={12} /> Next: {nextMatchCountdown}
            </span>
          )}
          <span className="venue-text">{match.venue}</span>
        </div>

        <div className="masthead-right-actions">
          {offlineCachedAt && (
            <span className="offline-chip" role="status">
              Offline · Saved {new Date(offlineCachedAt).toLocaleTimeString()}
            </span>
          )}
          <div className="page-tabs" role="tablist" aria-label="Match pages">
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'live'}
              className={`page-tab-btn ${activeView === 'live' ? 'active' : ''}`}
              onClick={() => setView('live')}
            >
              <Radio size={13} />
              <span>Live Hub</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'scorecard'}
              className={`page-tab-btn ${activeView === 'scorecard' ? 'active' : ''}`}
              onClick={() => setView('scorecard')}
            >
              <ClipboardList size={13} />
              <span>Scorecard</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'chart'}
              className={`page-tab-btn ${activeView === 'chart' ? 'active' : ''}`}
              onClick={() => setView('chart')}
            >
              <BarChart3 size={13} />
              <span>Analytics</span>
            </button>
          </div>
        </div>
      </div>

      {sc && (
        <div className="masthead-score-row" aria-live="polite">
          <div className="teams-versus-block">
            <div className="teams-vs-row">
              <div className={`team-chip ${homeBatting ? 'batting' : ''}`}>
                <span
                  className="team-swatch"
                  style={{ background: match.teams?.home?.color || '#4338ca' }}
                />
                <span>{match.teams?.home?.name}</span>
                <span className="team-abbr">{match.teams?.home?.shortName}</span>
              </div>
              <span className="vs-tag">VS</span>
              <div className={`team-chip ${awayBatting ? 'batting' : ''}`}>
                <span
                  className="team-swatch"
                  style={{ background: match.teams?.away?.color || '#e11d48' }}
                />
                <span>{match.teams?.away?.name}</span>
                <span className="team-abbr">{match.teams?.away?.shortName}</span>
              </div>
            </div>
            {inn1 && inn2 && sc.inningsNumber === 2 && (
              <span className="muted">
                1st Innings: <strong>{inn1.battingTeam}</strong>{' '}
                <span className="tabular">
                  {inn1.runs}/{inn1.wickets} ({inn1.overs} ov)
                </span>
              </span>
            )}
          </div>

          <div className="masthead-score-center">
            <div className="batting-badge">
              <span className="team-code">{sc.battingTeam}</span>
              <span className="innings-pill">Inn {sc.inningsNumber}</span>
            </div>
            <span className="runs-wickets tabular">
              {sc.runs}/{sc.wickets}
            </span>
            <span className="overs-text tabular">
              {sc.overs} / {match.oversPerInnings}.0 ov
            </span>
          </div>

          <div className="telemetry-strip">
            <div className="telemetry-pill">
              <span className="rate-label">CRR</span>
              <span className="rate-val tabular">{sc.runRate?.toFixed(2) ?? '0.00'}</span>
            </div>
            {match.target != null && sc.inningsNumber === 2 ? (
              <>
                <div className="telemetry-pill">
                  <span className="rate-label">Target</span>
                  <span className="rate-val tabular">{match.target}</span>
                </div>
                <div className="telemetry-pill highlight">
                  <span className="rate-label">Need</span>
                  <span className="rate-val tabular">
                    {sc.runsNeeded} ({sc.ballsRemaining}b)
                  </span>
                </div>
                {sc.requiredRunRate != null && (
                  <div className="telemetry-pill">
                    <span className="rate-label">RRR</span>
                    <span className="rate-val tabular">{sc.requiredRunRate.toFixed(2)}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="telemetry-pill">
                <span className="rate-label">Balls Left</span>
                <span className="rate-val tabular">
                  {Math.max(0, (match.oversPerInnings || 10) * 6 - (sc.legalBalls || 0))}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {match.target != null && sc?.inningsNumber === 2 && !match.result && (
        <div className="chase-bar-wrap" aria-label={`Chase progress ${chasePct}%`}>
          <div className="chase-bar-track">
            <div className="chase-bar-fill" style={{ width: `${chasePct}%` }} />
          </div>
          <span className="chase-pct tabular">{chasePct}% of target</span>
        </div>
      )}

      {match.result && (
        <div className="result-banner" role="status">
          <Trophy size={16} />
          <span>{match.result}</span>
        </div>
      )}
    </section>
  );
}

export function MatchPulseRail({ match, recentBalls }) {
  if (!match) return null;
  const sc = match.currentScorecard || match.innings?.[0];
  if (!sc) return null;

  const strikerStat = sc.batters?.find((b) => b.name === sc.striker);
  const nonStrikerStat = sc.batters?.find((b) => b.name === sc.nonStriker);
  const bowlerStat = sc.bowlers?.find((b) => b.name === sc.currentBowler);
  const lastSix = (recentBalls || []).slice(0, 6).reverse();
  const completedSummaries = (match.innings || []).filter((i) => i.summary?.generated);

  return (
    <div className="stack-col">
      <div className="crease-card">
        <div className="crease-head">
          <span className="crease-label">At the Crease</span>
          <span className="on-strike-tag">On Strike</span>
        </div>
        <div className="player-row active">
          <span className="player-name">
            <Zap size={13} className="strike-icon" /> {sc.striker}*
          </span>
          <span className="player-fig tabular">
            {strikerStat
              ? `${strikerStat.runs} (${strikerStat.balls}) · SR ${calcSR(
                  strikerStat.runs,
                  strikerStat.balls
                )}`
              : '0 (0)'}
          </span>
        </div>
        <div className="player-row">
          <span className="player-name">{sc.nonStriker}</span>
          <span className="player-fig tabular">
            {nonStrikerStat
              ? `${nonStrikerStat.runs} (${nonStrikerStat.balls}) · SR ${calcSR(
                  nonStrikerStat.runs,
                  nonStrikerStat.balls
                )}`
              : '0 (0)'}
          </span>
        </div>
      </div>

      <div className="crease-card">
        <div className="crease-head">
          <span className="crease-label">Bowling Spell</span>
          <span className="crease-label tabular">Recent</span>
        </div>
        <div className="player-row active">
          <span className="player-name">
            <Flame size={13} className="bowl-icon" /> {sc.currentBowler}
          </span>
          <span className="player-fig tabular">
            {bowlerStat
              ? `${bowlerStat.wickets}/${bowlerStat.runsConceded} (${formatBowlerOvers(
                  bowlerStat.legalBalls
                )}) · ${calcEcon(bowlerStat.runsConceded, bowlerStat.legalBalls)}`
              : '0/0 (0.0)'}
          </span>
        </div>
        <div className="recent-strip" aria-label="Recent deliveries">
          <span className="recent-label">Last 6:</span>
          {lastSix.length === 0 ? (
            <span className="muted">Waiting for 1st ball</span>
          ) : (
            lastSix.map((b) => <BallPill key={b.seq} ball={b} />)
          )}
        </div>
      </div>

      {completedSummaries.length > 0 && (
        <div className="innings-summary-card">
          {completedSummaries.map((inn) => (
            <div key={inn.inningsNumber} className="summary-block">
              <div className="summary-heading">
                <Sparkles size={14} />
                <span>
                  Inn {inn.inningsNumber} Highlights ({inn.battingTeam})
                </span>
              </div>
              <ul className="summary-list">
                {inn.summary.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FullScorecardView({ match }) {
  const sc = match?.currentScorecard || match?.innings?.[0];
  const [scorecardInn, setScorecardInn] = useState(sc?.inningsNumber || 1);

  if (!match) return null;
  const activeInnForTable =
    match.innings?.find((i) => i.inningsNumber === scorecardInn) || sc;

  if (!activeInnForTable) return null;

  return (
    <section className="card full-scorecard" aria-label="Full match scorecard">
      <div className="panel-header">
        <div className="panel-title">
          <ClipboardList size={17} className="icon-accent" />
          <h2>Full Scorecard</h2>
        </div>
        <div className="inn-switcher">
          {(match.innings || []).map((inn) => (
            <button
              key={inn.inningsNumber}
              type="button"
              className={`tab-pill sm ${scorecardInn === inn.inningsNumber ? 'active' : ''}`}
              onClick={() => setScorecardInn(inn.inningsNumber)}
            >
              {inn.battingTeam} ({inn.runs}/{inn.wickets})
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="scorecard-section-label">Batting</div>
        <div className="table-wrap">
          <table className="score-table">
            <thead>
              <tr>
                <th>Batter</th>
                <th>R</th>
                <th>B</th>
                <th>4s</th>
                <th>6s</th>
                <th>SR</th>
              </tr>
            </thead>
            <tbody>
              {activeInnForTable.batters?.map((b) => (
                <tr key={b.name}>
                  <td>
                    <div className="td-player">
                      <span>
                        {b.name}
                        {!b.out && activeInnForTable.striker === b.name ? '*' : ''}
                      </span>
                      <small className="dismissal-note">{b.out ? b.dismissal : 'not out'}</small>
                    </div>
                  </td>
                  <td className="tabular">
                    <strong>{b.runs}</strong>
                  </td>
                  <td className="tabular">{b.balls}</td>
                  <td className="tabular">{b.fours}</td>
                  <td className="tabular">{b.sixes}</td>
                  <td className="tabular">{calcSR(b.runs, b.balls)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="extras-strip">
        Extras:{' '}
        <strong className="tabular">
          {(activeInnForTable.extras?.wides || 0) +
            (activeInnForTable.extras?.noBalls || 0) +
            (activeInnForTable.extras?.byes || 0) +
            (activeInnForTable.extras?.legByes || 0)}
        </strong>{' '}
        (wd {activeInnForTable.extras?.wides || 0}, nb {activeInnForTable.extras?.noBalls || 0}, b{' '}
        {activeInnForTable.extras?.byes || 0}, lb {activeInnForTable.extras?.legByes || 0})
      </div>

      <div>
        <div className="scorecard-section-label">Bowling</div>
        <div className="table-wrap">
          <table className="score-table">
            <thead>
              <tr>
                <th>Bowler</th>
                <th>O</th>
                <th>R</th>
                <th>W</th>
                <th>Econ</th>
              </tr>
            </thead>
            <tbody>
              {activeInnForTable.bowlers?.map((bw) => (
                <tr key={bw.name}>
                  <td>{bw.name}</td>
                  <td className="tabular">{formatBowlerOvers(bw.legalBalls)}</td>
                  <td className="tabular">{bw.runsConceded}</td>
                  <td className="tabular">
                    <strong>{bw.wickets}</strong>
                  </td>
                  <td className="tabular">{calcEcon(bw.runsConceded, bw.legalBalls)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
