import { formatGoal, DIRECTION_LABELS } from './goalBits.js';

// Short period names for the strip: "Jan" or "Q1"
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortPeriod = (p) => (p.includes('Q') ? p.slice(5) : MONTHS[Number(p.slice(5)) - 1]);

// One KPI: the yearly target, the target for each period, and results so far
export default function GoalCard({ kpi, year, actions }) {
  return (
    <article className="card goal">
      <header className="goal__head">
        <div>
          <h3>{kpi.name}</h3>
          <span className="goal__meta">
            {kpi.department} · {kpi.share}% of your results · {DIRECTION_LABELS[kpi.direction]}
          </span>
        </div>
        <div className="goal__target">
          <span>{kpi.kind === 'rate' ? 'Every period' : `For ${year}`}</span>
          <strong>{kpi.direction === 'down' ? 'At most ' : ''}{formatGoal(kpi.yourTarget, kpi.unit)}</strong>
          {kpi.ownTarget && <em>Own target (department: {formatGoal(kpi.departmentTarget, kpi.unit)})</em>}
          {kpi.proRata && kpi.kind !== 'rate' && <em>Share for the time here (full year: {formatGoal(kpi.yearlyTarget, kpi.unit)})</em>}
        </div>
      </header>
      {kpi.description && <p className="goal__desc">{kpi.description}</p>}
      {kpi.pending && (
        <p className="goal__pending">
          Waiting for HR: {kpi.pending.by ? `${kpi.pending.by} proposed` : 'proposed'} {formatGoal(kpi.pending.target, kpi.unit)} for the year{kpi.pending.note ? ` (“${kpi.pending.note}”)` : ''}
        </p>
      )}
      <ol className="goal__periods">
        {kpi.periods.map((p) => (
          <li key={p.period} className={p.score ? `is-score-${p.score}` : ''} title={p.partial ? 'A share of this period (joined part-way through)' : undefined}>
            <span className="goal__period">{shortPeriod(p.period)}{p.partial ? '*' : ''}</span>
            <span className="goal__p-target">{formatGoal(p.target, kpi.unit)}</span>
            {p.actual !== null ? (
              <span className="goal__p-actual">{formatGoal(p.actual, kpi.unit)} · {Math.round(p.achievement)}%</span>
            ) : (
              <span className="goal__p-actual muted">-</span>
            )}
          </li>
        ))}
      </ol>
      {actions && <div className="goal__actions">{actions}</div>}
    </article>
  );
}
