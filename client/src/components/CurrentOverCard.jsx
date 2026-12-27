import React, { useMemo } from 'react';
import { CircleDot, Flame } from 'lucide-react';

function describeDelivery(ball) {
  if (ball.isWicket) {
    return {
      short: 'W',
      tag: 'WICKET',
      cls: 'over-ball-wicket',
      title: `Wicket (${ball.wicketType || 'out'})`,
    };
  }
  if (ball.extraType === 'wide') {
    return {
      short: `${ball.totalRuns}wd`,
      tag: 'WIDE',
      cls: 'over-ball-extra',
      title: `Wide +${ball.totalRuns}`,
    };
  }
  if (ball.extraType === 'no_ball') {
    return {
      short: `${ball.totalRuns}nb`,
      tag: 'NO BALL',
      cls: 'over-ball-extra',
      title: `No ball +${ball.totalRuns}`,
    };
  }
  if (ball.extraType === 'bye' || ball.extraType === 'leg_bye') {
    const code = ball.extraType === 'bye' ? 'b' : 'lb';
    return {
      short: `${ball.totalRuns}${code}`,
      tag: ball.extraType === 'bye' ? 'BYE' : 'LEG BYE',
      cls: 'over-ball-extra',
      title: `${ball.extraType === 'bye' ? 'Bye' : 'Leg bye'} ${ball.totalRuns}`,
    };
  }
  if (ball.batterRuns === 6) {
    return {
      short: '6',
      tag: 'SIX',
      cls: 'over-ball-six',
      title: 'Six!',
    };
  }
  if (ball.batterRuns === 4) {
    return {
      short: '4',
      tag: 'FOUR',
      cls: 'over-ball-four',
      title: 'Four!',
    };
  }
  if (ball.batterRuns === 0) {
    return {
      short: '0',
      tag: 'DOT',
      cls: 'over-ball-dot',
      title: 'Dot ball',
    };
  }
  return {
    short: String(ball.batterRuns),
    tag: ball.batterRuns === 1 ? '1 RUN' : `${ball.batterRuns} RUNS`,
    cls: 'over-ball-run',
    title: `${ball.batterRuns} run${ball.batterRuns === 1 ? '' : 's'}`,
  };
}

export function CurrentOverCard({ match, balls }) {
  const overData = useMemo(() => {
    if (!match) return null;
    const sc = match.currentScorecard || match.innings?.[0];
    if (!sc) return null;

    const inningsNumber = sc.inningsNumber || match.currentInnings || 1;
    const legalBalls = sc.legalBalls || 0;
    const maxLegal = (match.oversPerInnings || 10) * 6;

    const isDone = match.status === 'completed' || legalBalls >= maxLegal;
    const activeOver = isDone
      ? Math.max(1, Math.floor(Math.max(0, legalBalls - 1) / 6) + 1)
      : Math.floor(legalBalls / 6) + 1;

    const inningsBalls = (balls || []).filter((b) => b.innings === inningsNumber);

    const thisOverBalls = inningsBalls
      .filter((b) => b.over === activeOver)
      .sort((a, b) => a.seq - b.seq);

    const legalCount = thisOverBalls.filter((b) => b.isLegal !== false).length;
    const overRuns = thisOverBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0);
    const overWickets = thisOverBalls.filter((b) => b.isWicket).length;

    const bowlerName =
      (isDone && thisOverBalls[thisOverBalls.length - 1]?.bowler) ||
      thisOverBalls[0]?.bowler ||
      sc.currentBowler ||
      '—';

    let prevOverSummary = null;
    if (thisOverBalls.length === 0 && activeOver > 1) {
      const prevBalls = inningsBalls.filter((b) => b.over === activeOver - 1);
      if (prevBalls.length > 0) {
        const prevRuns = prevBalls.reduce((s, b) => s + (b.totalRuns || 0), 0);
        const prevWkts = prevBalls.filter((b) => b.isWicket).length;
        prevOverSummary = {
          over: activeOver - 1,
          runs: prevRuns,
          wickets: prevWkts,
        };
      }
    }

    const remainingLegal = Math.max(0, 6 - legalCount);

    return {
      inningsNumber,
      activeOver,
      legalCount,
      remainingLegal,
      overRuns,
      overWickets,
      bowlerName,
      thisOverBalls,
      prevOverSummary,
      isDone,
    };
  }, [match, balls]);

  if (!overData) return null;

  return (
    <section className="this-over-card" aria-label="Current over ball by ball summary">
      <div className="this-over-left">
        <div className="this-over-title-row">
          <span className="this-over-eyebrow">
            <CircleDot size={13} />
            {overData.isDone ? 'FINAL OVER' : 'THIS OVER'}
          </span>
          <span className="this-over-num tabular">Over {overData.activeOver}</span>
          <span className="this-over-inn">Inn {overData.inningsNumber}</span>
        </div>

        <div className="this-over-meta-row">
          <span className="this-over-bowler">
            <Flame size={13} className="bowl-icon" />
            <span>
              Bowler: <strong>{overData.bowlerName}</strong>
            </span>
          </span>
          <span className="this-over-runs tabular">
            {overData.overRuns} {overData.overRuns === 1 ? 'run' : 'runs'}
            {overData.overWickets > 0
              ? ` · ${overData.overWickets} wkt${overData.overWickets > 1 ? 's' : ''}`
              : ''}
          </span>
        </div>

        {overData.prevOverSummary && (
          <div className="this-over-prev">
            Last Over (Ov {overData.prevOverSummary.over}):{' '}
            <strong className="tabular">{overData.prevOverSummary.runs} runs</strong>
            {overData.prevOverSummary.wickets > 0
              ? ` · ${overData.prevOverSummary.wickets} wkt`
              : ''}
          </div>
        )}
      </div>

      <div className="this-over-balls" role="list" aria-label={`Over ${overData.activeOver} deliveries`}>
        {overData.thisOverBalls.map((ball) => {
          const d = describeDelivery(ball);
          return (
            <div
              key={ball.seq}
              role="listitem"
              className={`over-slot ${d.cls}`}
              title={`${ball.overLabel}: ${d.title} (${ball.batter})`}
            >
              <span className="over-slot-circle tabular">{d.short}</span>
              <span className="over-slot-label">{d.tag}</span>
            </div>
          );
        })}

        {Array.from({ length: overData.remainingLegal }).map((_, idx) => {
          const ballNo = overData.legalCount + idx + 1;
          return (
            <div
              key={`empty-${ballNo}`}
              role="listitem"
              className={`over-slot over-slot-empty ${idx === 0 && !overData.isDone ? 'is-next' : ''}`}
              aria-label={`Ball ${ballNo} upcoming`}
            >
              <span className="over-slot-circle tabular">{ballNo}</span>
              <span className="over-slot-label">
                {idx === 0 && !overData.isDone ? 'NEXT' : `BALL ${ballNo}`}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
