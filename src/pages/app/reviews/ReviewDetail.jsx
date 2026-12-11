import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Ban, CheckCircle2, FastForward, Save, Send, Trash2, Undo2 } from 'lucide-react';
import Badge from '../../../components/Badge.jsx';
import Modal from '../../../components/Modal.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { REVIEW_STATUS_LABELS, formatDate, formatHours, periodLabel, scoreLabel } from '../../../utils/format.js';
import { achievementFor, scoreFor, formatGoal } from '../goals/goalBits.js';
import './ReviewDetail.css';

const RATING_WORDS = { 1: 'Unsatisfactory', 2: 'Needs improvement', 3: 'Meets expectations', 4: 'Exceeds expectations', 5: 'Outstanding' };

const STEPS = [
  { id: 'self_review', label: 'Self-assessment' },
  { id: 'manager_review', label: 'Line manager rates' },
  { id: 'hr_signoff', label: 'HR signs off' },
  { id: 'acknowledgement', label: 'Employee confirms' },
  { id: 'completed', label: 'Done' },
];

// 1–5 buttons. Read-only when onChange is not given.
function RatingPicker({ value, onChange, label }) {
  if (!onChange) {
    return value ? <span className="rating rating--static" title={RATING_WORDS[value]}>{value}</span> : <span className="muted">-</span>;
  }
  return (
    <div className="rating" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          title={RATING_WORDS[n]}
          className={value === n ? 'is-on' : ''}
          onClick={() => onChange(n)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

// Weighted score out of 5 from the ratings on screen (matches the server's sum)
function liveScore(rows, field) {
  const rated = rows.filter((r) => r[field]);
  const w = rated.reduce((s, r) => s + r.weight, 0);
  return w ? rated.reduce((s, r) => s + r[field] * r.weight, 0) / w : null;
}

// Results against each KPI's target for the period. The employee enters what they achieved;
// the line manager confirms it. % of target → a 1–5 score (same rules as the server).
function KpiResults({ kpis, mode, onChange, weight }) {
  const totalWeight = kpis.reduce((s, k) => s + k.weight, 0) || 1;
  const live = (k) => {
    const actual = mode === 'manager' ? k.actual : null;
    if (mode !== 'manager' || actual === '' || actual === null) return { achievement: k.achievement, score: k.score };
    const achievement = achievementFor({ direction: k.direction, target: k.target, actual });
    return { achievement, score: scoreFor(achievement) };
  };
  return (
    <section className="card">
      <header className="card__header">
        <h2>Results against targets</h2>
        <span className="muted">{weight}% of the score</span>
      </header>
      <div className="table-wrap">
        <table className="table review__table review__kpis">
          <thead>
            <tr><th>Target this period</th><th>Weight</th><th>Self</th><th>Achieved</th><th>% of target</th><th>Score</th></tr>
          </thead>
          <tbody>
            {kpis.map((k) => {
              const { achievement, score } = live(k);
              return (
                <tr key={k.id}>
                  <td>
                    <strong>{k.name}</strong>
                    <span className="review__target">{k.direction === 'down' ? 'At most ' : ''}{formatGoal(k.target, k.unit)}</span>
                    {mode === 'manager' ? (
                      <input className="field__input review__comment" placeholder="Comment (optional)" value={k.comment} onChange={(e) => onChange(k.id, 'comment', e.target.value)} aria-label={`Comment on ${k.name}`} />
                    ) : (
                      k.comment && <p className="review__row-comment">{k.comment}</p>
                    )}
                  </td>
                  <td className="muted">{Math.round((k.weight / totalWeight) * 100)}%</td>
                  <td>
                    {mode === 'self' ? (
                      <input type="number" min="0" step="any" className="field__input review__actual" value={k.self_actual} onChange={(e) => onChange(k.id, 'self_actual', e.target.value)} aria-label={`What you achieved for ${k.name}`} />
                    ) : k.self_actual === null || k.self_actual === '' ? <span className="muted">-</span> : formatGoal(k.self_actual, k.unit)}
                  </td>
                  <td>
                    {mode === 'manager' ? (
                      <input type="number" min="0" step="any" className="field__input review__actual" value={k.actual} onChange={(e) => onChange(k.id, 'actual', e.target.value)} aria-label={`Achieved for ${k.name}`} />
                    ) : k.actual === null || k.actual === '' ? <span className="muted">-</span> : formatGoal(k.actual, k.unit)}
                  </td>
                  <td>{achievement === null || achievement === undefined ? <span className="muted">-</span> : `${Number(achievement)}%`}</td>
                  <td>{score ? <span className="rating rating--static">{Number(score)}</span> : <span className="muted">-</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted review__bands">Under 50% of target → 1 · 50–74% → 2 · 75–89% → 3 · 90–109% → 4 · 110% and over → 5. For “at most” targets, lower is better.</p>
    </section>
  );
}

function Facts({ facts }) {
  if (!facts) return <p className="card__body muted">This period hasn’t started yet.</p>;
  const t = facts.tasks;
  const rows = [
    ['Working days', facts.workingDays],
    ['Days clocked in', facts.daysPresent],
    ['Days on leave', facts.leaveDays],
    ['Not clocked in', facts.absentDays, facts.absentDays > 0 ? 'warn' : ''],
    ['Late arrivals', facts.late, facts.late > 0 ? 'warn' : ''],
    ['Flagged clock-ins', facts.flagged, facts.flagged > 0 ? 'warn' : ''],
    ['Average day', facts.avgMinutesWorked ? formatHours(facts.avgMinutesWorked) : '-'],
  ];
  const taskRows = [
    ['Tasks due', t.assigned],
    ['Done', t.done],
    ['Done on time', t.assigned ? `${t.onTime} (${Math.round((t.onTime / t.assigned) * 100)}%)` : '-'],
    ['Still open', t.stillOpen, t.stillOpen > 0 ? 'warn' : ''],
  ];
  const list = (items) => (
    <dl className="review-facts">
      {items.map(([label, value, tone]) => (
        <div key={label} className={tone ? `is-${tone}` : ''}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <div className="card__body">
      <p className="review-facts__title">Attendance</p>
      {list(rows)}
      <p className="review-facts__title">Tasks</p>
      {list(taskRows)}
      <p className="muted review-facts__note">Up to {formatDate(facts.upTo)}. “Not clocked in” can include public holidays.</p>
    </div>
  );
}

// Delete a review (e.g. its KPIs were wrong). Once someone has filled it in, a reason is
// required   it goes in the activity log and the employee is told.
function DeleteReviewModal({ review, onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const needsReason = review.deleteNeedsReason;

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await api(`/api/reviews/${review.id}`, { method: 'DELETE', body: { reason } });
      toast.success('Review deleted');
      navigate('/reviews?tab=team');
    } catch (err) {
      setError(err.errors?.reason || err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Delete this review?"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Keep it</button>
          <button type="button" className="btn btn--danger" disabled={busy || (needsReason && reason.trim().length < 5)} onClick={remove}>
            <Trash2 size={16} /> Delete review
          </button>
        </>
      }
    >
      <div className="review__delete">
        <p>
          {review.first_name}’s {periodLabel(review.period)} review and all its ratings will be removed for good. You can then start a new one for the same period.
        </p>
        {needsReason && (
          <>
            <p className="muted">It has already been filled in, so {review.first_name} will be told it was removed, with your reason.</p>
            <label className="field">
              <span className="field__label">Why is it being deleted?</span>
              <textarea className="field__input" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The sales KPI weighting was wrong this month" autoFocus />
            </label>
          </>
        )}
        {error && <p className="field__error">{error}</p>}
      </div>
    </Modal>
  );
}

export default function ReviewDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data: review, loading, error, setData } = useApi(`/api/reviews/${id}`);
  const [rows, setRows] = useState([]);
  const [kpis, setKpis] = useState([]);
  const [signoffNote, setSignoffNote] = useState('');
  const [text, setText] = useState({ selfSummary: '', managerSummary: '', goals: '', comment: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!review) return;
    setRows(review.scores.map((s) => ({ ...s, comment: s.comment || '' })));
    const blank = (v) => (v === null || v === undefined ? '' : v);
    setKpis((review.kpis || []).map((k) => ({ ...k, comment: k.comment || '', self_actual: blank(k.self_actual), actual: blank(review.canManagerReview && k.actual === null ? k.self_actual : k.actual) })));
    setText({
      selfSummary: review.self_summary || '',
      managerSummary: review.manager_summary || '',
      goals: review.goals || '',
      comment: review.employee_comment || '',
    });
  }, [review]);

  if (loading && !review) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  if (error) return <EmptyState title="Review not available" text={error} action={<Link to="/reviews" className="btn btn--outline">Back to reviews</Link>} />;

  const mode = review.canSelfReview ? 'self' : review.canManagerReview ? 'manager' : review.canAcknowledge ? 'acknowledge' : 'read';
  const setRow = (scoreId, field, value) => setRows((list) => list.map((r) => (r.id === scoreId ? { ...r, [field]: value } : r)));
  const setKpi = (kpiId, field, value) => setKpis((list) => list.map((k) => (k.id === kpiId ? { ...k, [field]: value } : k)));
  const onText = (e) => setText((t) => ({ ...t, [e.target.name]: e.target.value }));

  const call = async (path, method, body, message) => {
    setBusy(true);
    setFormError('');
    try {
      setData(await api(`/api/reviews/${id}/${path}`, { method, body }));
      if (message) toast.success(message);
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveSelf = (submit) =>
    call(
      'self',
      'PUT',
      { scores: rows.map((r) => ({ id: r.id, rating: r.self_rating })), kpis: kpis.map((k) => ({ id: k.id, actual: k.self_actual })), summary: text.selfSummary, submit },
      submit ? 'Self-assessment handed in' : 'Draft saved'
    );

  const saveManager = (submit) => {
    if (submit && !window.confirm('Submit this review? HR signs it off, then the employee sees it.')) return;
    call(
      'manager',
      'PUT',
      {
        scores: rows.map((r) => ({ id: r.id, rating: r.manager_rating, comment: r.comment })),
        kpis: kpis.map((k) => ({ id: k.id, actual: k.actual, comment: k.comment })),
        summary: text.managerSummary,
        goals: text.goals,
        submit,
      },
      submit ? 'Review submitted: HR will sign it off' : 'Draft saved'
    );
  };

  const signOff = (decision) => {
    if (decision === 'rejected' && !signoffNote.trim()) {
      toast.error('Say what needs changing');
      return;
    }
    call('signoff', 'POST', { decision, note: signoffNote }, decision === 'approved' ? 'Signed off: the employee has been emailed' : 'Sent back to the line manager');
  };

  const stepIndex = STEPS.findIndex((s) => s.id === review.status);
  const kpiWeight = review.kpi_weight ?? 70;
  // While the line manager rates: the score from what's on screen (matches the server's sum)
  const liveKpi = (() => {
    const scored = kpis
      .map((k) => ({ weight: k.weight, score: k.actual === '' ? null : scoreFor(achievementFor({ direction: k.direction, target: k.target, actual: k.actual })) }))
      .filter((k) => k.score);
    const w = scored.reduce((s, k) => s + k.weight, 0);
    return w ? scored.reduce((s, k) => s + k.score * k.weight, 0) / w : null;
  })();
  const liveBehaviour = liveScore(rows, 'manager_rating');
  const combine = (a, b) => (a === null ? b : b === null ? a : (a * kpiWeight + b * (100 - kpiWeight)) / 100);
  const results = mode === 'manager' ? liveKpi : review.kpi_score ? Number(review.kpi_score) : null;
  const behaviours = mode === 'manager' ? liveBehaviour : review.behaviour_score ? Number(review.behaviour_score) : null;
  const score = mode === 'manager' ? combine(liveKpi, liveBehaviour) : review.overall_score ? Number(review.overall_score) : null;
  const totalWeight = rows.reduce((s, r) => s + r.weight, 0);
  const hasKpis = kpis.length > 0;

  return (
    <div className="review">
      <div className="review__bar">
        <Link to={review.isEmployee ? '/reviews?tab=mine' : '/reviews?tab=team'} className="link-btn"><ArrowLeft size={16} /> Reviews</Link>
      </div>

      <header className="review__head">
        <div>
          <h1>{review.first_name} {review.last_name}</h1>
          <p className="muted">{review.job_title ? `${review.job_title} · ` : ''}{periodLabel(review.period)}</p>
        </div>
        <Badge status={review.status}>{REVIEW_STATUS_LABELS[review.status]}</Badge>
      </header>

      {review.status !== 'cancelled' && (
        <ol className="review__steps">
          {STEPS.map((s, i) => (
            <li key={s.id} className={i < stepIndex || review.status === 'completed' ? 'is-done' : i === stepIndex ? 'is-active' : ''}>
              {s.label}
            </li>
          ))}
        </ol>
      )}

      {mode === 'self' && <div className="review__notice">{hasKpis ? 'Enter what you achieved against each target, rate' : 'Rate'} yourself honestly on each behaviour (1–5) and add a few words about the period. Your line manager sees this once you hand it in.</div>}
      {mode === 'manager' && review.signoff_note && <div className="review__notice review__notice--amber"><Undo2 size={16} /> HR sent this back: “{review.signoff_note}”</div>}
      {mode === 'manager' && review.self_submitted_at === null && !review.signoff_note && <div className="review__notice">There is no self-assessment for this review.</div>}
      {mode === 'acknowledge' && <div className="review__notice review__notice--amber">Your line manager rated your review and HR has signed it off. Read it, add a comment if you like, and confirm.</div>}
      {review.waitingFor && mode === 'read' && review.status !== 'self_review' && <div className="review__notice">Waiting for {review.waitingFor} to {review.status === 'hr_signoff' ? 'sign it off' : 'rate it'}.</div>}
      {review.canSignOff && (
        <section className="card card__body review__signoff">
          <h3>Sign off this review</h3>
          <p className="muted">Check the results and ratings are fair and backed up. Signing off sends it to {review.first_name} to read. Or send it back to the line manager with what needs changing.</p>
          <textarea rows={2} className="field__input" value={signoffNote} onChange={(e) => setSignoffNote(e.target.value)} placeholder="Note (needed if you send it back)" maxLength={500} />
          <div className="review__buttons">
            <button type="button" className="btn btn--outline" disabled={busy} onClick={() => signOff('rejected')}><Undo2 size={16} /> Send back</button>
            <button type="button" className="btn btn--success" disabled={busy} onClick={() => signOff('approved')}><CheckCircle2 size={16} /> Sign off</button>
          </div>
        </section>
      )}
      {review.status === 'self_review' && review.isManager && (
        <div className="review__notice">
          Waiting for {review.first_name} to rate themselves.
          <button type="button" className="link-btn" disabled={busy} onClick={() => window.confirm('Skip the self-assessment and write the review now?') && call('skip-self', 'POST', undefined, 'Self-assessment skipped')}>
            <FastForward size={14} /> Skip it
          </button>
        </div>
      )}
      {formError && <div className="form__alert"><AlertCircle size={18} /> {formError}</div>}

      <div className="review__layout">
        <div className="review__main">
          {hasKpis && <KpiResults kpis={kpis} mode={mode} onChange={setKpi} weight={kpiWeight} />}
          <section className="card">
            <header className="card__header"><h2>{hasKpis ? 'Behaviours' : 'Ratings'}</h2><span className="muted">{hasKpis ? `${100 - kpiWeight}% of the score · ` : ''}1 = unsatisfactory · 5 = outstanding</span></header>
            <div className="table-wrap">
              <table className="table review__table">
                <thead>
                  <tr><th>What’s rated</th><th>Weight</th><th>Self</th><th>Manager</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        {mode === 'manager' ? (
                          <input className="field__input review__comment" placeholder="Comment (optional)" value={r.comment} onChange={(e) => setRow(r.id, 'comment', e.target.value)} aria-label={`Comment on ${r.name}`} />
                        ) : (
                          r.comment && <p className="review__row-comment">{r.comment}</p>
                        )}
                      </td>
                      <td className="muted">{Math.round((r.weight / totalWeight) * 100)}%</td>
                      <td><RatingPicker value={r.self_rating} label={`Self rating for ${r.name}`} onChange={mode === 'self' ? (v) => setRow(r.id, 'self_rating', v) : null} /></td>
                      <td><RatingPicker value={r.manager_rating} label={`Manager rating for ${r.name}`} onChange={mode === 'manager' ? (v) => setRow(r.id, 'manager_rating', v) : null} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card card__body review__texts">
            <div>
              <h3>{review.isEmployee ? 'How the period went (you)' : 'Employee’s view'}</h3>
              {mode === 'self' ? (
                <textarea name="selfSummary" rows={4} className="field__input" value={text.selfSummary} onChange={onText} placeholder="What went well, what was hard, what help you need" />
              ) : (
                <p className="review__para">{review.self_summary || <span className="muted">-</span>}</p>
              )}
            </div>
            <div>
              <h3>Manager’s summary</h3>
              {mode === 'manager' ? (
                <textarea name="managerSummary" rows={4} className="field__input" value={text.managerSummary} onChange={onText} placeholder="Strengths, what to improve, examples" />
              ) : (
                <p className="review__para">{review.manager_summary || <span className="muted">-</span>}</p>
              )}
            </div>
            <div>
              <h3>Goals for next period</h3>
              {mode === 'manager' ? (
                <textarea name="goals" rows={3} className="field__input" value={text.goals} onChange={onText} placeholder="e.g. Open 3 new accounts; no late arrivals" />
              ) : (
                <p className="review__para">{review.goals || <span className="muted">-</span>}</p>
              )}
            </div>
            {(mode === 'acknowledge' || review.employee_comment) && (
              <div>
                <h3>Employee’s comment</h3>
                {mode === 'acknowledge' ? (
                  <textarea name="comment" rows={3} className="field__input" value={text.comment} onChange={onText} placeholder="Optional: anything you’d like on record" />
                ) : (
                  <p className="review__para">{review.employee_comment}</p>
                )}
              </div>
            )}

            <div className="review__buttons">
              {mode === 'self' && (
                <>
                  <button type="button" className="btn btn--outline" disabled={busy} onClick={() => saveSelf(false)}><Save size={16} /> Save draft</button>
                  <button type="button" className="btn btn--primary" disabled={busy} onClick={() => saveSelf(true)}><Send size={16} /> Hand in</button>
                </>
              )}
              {mode === 'manager' && (
                <>
                  <button type="button" className="btn btn--outline" disabled={busy} onClick={() => saveManager(false)}><Save size={16} /> Save draft</button>
                  <button type="button" className="btn btn--primary" disabled={busy} onClick={() => saveManager(true)}><Send size={16} /> Submit to HR</button>
                </>
              )}
              {mode === 'acknowledge' && (
                <button type="button" className="btn btn--success" disabled={busy} onClick={() => call('acknowledge', 'POST', { comment: text.comment }, 'Thanks: review confirmed')}>
                  <CheckCircle2 size={16} /> I’ve read it: confirm
                </button>
              )}
              {review.canCancel && (
                <button type="button" className="btn btn--ghost review__cancel" disabled={busy} onClick={() => window.confirm('Cancel this review? You can start a new one for the same period.') && call('cancel', 'POST', undefined, 'Review cancelled')}>
                  <Ban size={16} /> Cancel review
                </button>
              )}
              {review.canDelete && (
                <button type="button" className={`btn btn--ghost review__delete-btn${review.canCancel ? '' : ' review__cancel'}`} disabled={busy} onClick={() => setDeleting(true)}>
                  <Trash2 size={16} /> Delete
                </button>
              )}
            </div>
          </section>
        </div>

        <aside className="review__side">
          <section className="card card__body review__overall">
            <span className="muted">Overall score</span>
            <strong>{score ? score.toFixed(2) : '-'}</strong>
            <span>{score ? scoreLabel(score) : review.isEmployee && !['acknowledgement', 'completed'].includes(review.status) ? 'Shown once HR signs it off' : 'Not rated yet'}</span>
            {hasKpis && (score || results || behaviours) && (
              <dl className="review__split">
                <div><dt>Results ({kpiWeight}%)</dt><dd>{results ? results.toFixed(2) : '-'}</dd></div>
                <div><dt>Behaviours ({100 - kpiWeight}%)</dt><dd>{behaviours ? behaviours.toFixed(2) : '-'}</dd></div>
              </dl>
            )}
            {review.selfScore && <small className="muted">Self-assessment: {Number(review.selfScore).toFixed(2)}</small>}
            {review.reviewer_name && <small className="muted">Reviewed by {review.reviewer_name}</small>}
          </section>
          <section className="card">
            <header className="card__header"><h2>The facts</h2></header>
            <Facts facts={review.facts} />
          </section>
        </aside>
      </div>
      {deleting && <DeleteReviewModal review={review} onClose={() => setDeleting(false)} />}
    </div>
  );
}
