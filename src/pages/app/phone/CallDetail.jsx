import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Flag, Star, Trash2 } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import BackLink from '../../../components/BackLink.jsx';
import Badge from '../../../components/Badge.jsx';
import Field from '../../../components/Field.jsx';
import LinkedText from '../../../components/LinkedText.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatDateTime, formatMoney, timeAgo } from '../../../utils/format.js';
import { CALL_STATUS, duration, otherParty, showNumber } from './phoneFormat.js';
import './CallDetail.css';

// One call: who, when, how long, the recording, notes, flag and manager reviews
export default function CallDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data: call, error, setData } = useApi(`/api/phone/calls/${id}`);
  const [notes, setNotes] = useState(null);
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');

  if (error) return <p className="muted">{error}</p>;
  if (!call) return <div className="page-loader"><span className="page-loader__spinner" /></div>;

  const run = async (fn, message) => {
    try {
      setData(await fn());
      if (message) toast.success(message);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    }
  };
  const saveNotes = () => run(() => api(`/api/phone/calls/${id}/notes`, { method: 'PUT', body: { notes } }), 'Notes saved').then((ok) => ok && setNotes(null));
  const toggleFlag = () => {
    const note = call.flagged ? null : window.prompt('Why flag this call? (optional, e.g. “use for training”)', '');
    if (note === null && !call.flagged) return;
    run(() => api(`/api/phone/calls/${id}/flag`, { method: 'PUT', body: { flagged: !call.flagged, note: note || undefined } }), call.flagged ? 'Flag removed' : 'Call flagged');
  };
  const saveReview = (e) => {
    e.preventDefault();
    if (!score) return toast.error('Choose a score from 1 to 5');
    return run(() => api(`/api/phone/calls/${id}/review`, { method: 'PUT', body: { score, comment } }), 'Review saved').then((ok) => ok && (setScore(0), setComment('')));
  };
  const status = CALL_STATUS[call.status] || { label: call.status };
  const theirNumber = call.direction === 'outbound' ? call.to_number : call.from_number;

  return (
    <div className="call-detail">
      <BackLink fallback="/phone" label="Phone" />
      <PageHeader
        title={`${call.direction === 'outbound' ? 'Call to' : 'Call from'} ${otherParty(call)}`}
        subtitle={`${formatDateTime(call.started_at)} · ${showNumber(theirNumber)}`}
        actions={call.canReview && (
          <button type="button" className={`btn ${call.flagged ? 'btn--remind' : 'btn--outline'}`} onClick={toggleFlag}>
            <Flag size={16} /> {call.flagged ? 'Flagged' : 'Flag'}
          </button>
        )}
      />

      <div className="call-detail__layout">
        <div>
          {call.recording_url ? (
            <section className="card card__body">
              <h2>Recording</h2>
              <audio controls preload="none" src={call.recording_url} className="call-detail__audio">
                <track kind="captions" />
              </audio>
            </section>
          ) : call.recording_deleted_at ? (
            <p className="muted">The recording was deleted after the company’s keep-for period.</p>
          ) : null}

          <section className="card card__body">
            <div className="call-detail__head">
              <h2>Notes</h2>
              {call.canEditNotes && notes === null && <button type="button" className="btn btn--ghost btn--sm" onClick={() => setNotes(call.notes || '')}>{call.notes ? 'Edit' : 'Add notes'}</button>}
            </div>
            {notes === null ? (
              call.notes ? <p className="call-detail__notes"><LinkedText text={call.notes} /></p> : <p className="muted">No notes.</p>
            ) : (
              <>
                <textarea className="field__input" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was agreed, what to follow up…" aria-label="Notes" />
                <div className="row-actions call-detail__buttons">
                  <button type="button" className="btn btn--primary btn--sm" onClick={saveNotes}>Save</button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setNotes(null)}>Cancel</button>
                </div>
              </>
            )}
          </section>

          <section className="card card__body">
            <h2>Reviews</h2>
            {call.flagged && <p className="call-detail__flag"><Flag size={14} /> Flagged{call.flagged_by_name ? ` by ${call.flagged_by_name}` : ''}{call.flag_note ? `: ${call.flag_note}` : ''}</p>}
            {call.reviews.length === 0 && <p className="muted">No reviews yet.</p>}
            <ul className="call-detail__reviews">
              {call.reviews.map((r) => (
                <li key={r.id}>
                  <div>
                    <strong>{r.reviewer_name}</strong> <Stars value={r.score} /> <span className="muted">{timeAgo(r.updated_at || r.created_at)}</span>
                    {r.comment && <p>{r.comment}</p>}
                  </div>
                  {r.reviewer_user_id === call.myReview?.reviewer_user_id && (
                    <button type="button" className="icon-btn" aria-label="Delete my review" onClick={() => run(() => api(`/api/phone/calls/${id}/review`, { method: 'DELETE' }), 'Review deleted')}><Trash2 size={15} /></button>
                  )}
                </li>
              ))}
            </ul>
            {call.canReview && (
              <form className="call-detail__review" onSubmit={saveReview}>
                <Field label={call.myReview ? 'Change your review' : 'Review this call'} name="score">
                  <div className="call-detail__pick" role="radiogroup" aria-label="Score">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={score === n} className={n <= score ? 'is-on' : ''} onClick={() => setScore(n)} aria-label={`${n} out of 5`}>
                        <Star size={22} />
                      </button>
                    ))}
                  </div>
                </Field>
                <textarea className="field__input" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What went well, what to do differently" aria-label="Comment" />
                <button type="submit" className="btn btn--primary btn--sm">Save review</button>
              </form>
            )}
          </section>
        </div>

        <aside className="card card__body call-detail__facts">
          <dl>
            <dt>Result</dt><dd><Badge tone={status.tone}>{status.label}</Badge></dd>
            <dt>Staff</dt><dd>{call.first_name ? `${call.first_name} ${call.last_name}` : 'Nobody answered'}</dd>
            {call.customer_id && <><dt>Customer</dt><dd><Link to={`/customers/${call.customer_id}`}>{call.customer_name}</Link></dd></>}
            <dt>Talk time</dt><dd>{duration(call.duration_sec)}</dd>
            {call.menu_choice && <><dt>Menu choice</dt><dd>Pressed {call.menu_choice}</dd></>}
            {call.call_mode && <><dt>How</dt><dd>{call.call_mode === 'phone' ? 'Through their mobile' : 'From the browser'}</dd></>}
            {call.charge_kobo !== undefined && (
              <><dt>Cost</dt><dd>{formatMoney(call.charge_kobo + (call.recording_charge_kobo || 0))}{call.billed_minutes ? ` · ${call.billed_minutes} min` : ''}</dd></>
            )}
          </dl>
        </aside>
      </div>
    </div>
  );
}

function Stars({ value }) {
  return (
    <span className="call-detail__stars" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={13} className={n <= value ? 'is-on' : ''} />)}
    </span>
  );
}
