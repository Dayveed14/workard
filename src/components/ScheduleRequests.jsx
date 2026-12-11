import { useState } from 'react';
import { ArrowRight, CalendarClock, Check, X } from 'lucide-react';
import Avatar from './Avatar.jsx';
import EmptyState from './EmptyState.jsx';
import ReviewModal from './ReviewModal.jsx';
import { describeSchedule } from './AttendanceSchedule.jsx';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { fullName, timeAgo } from '../utils/format.js';
import './ScheduleRequests.css';

// Attendance → "Schedule requests": staff asking to change their working days / hours.
// Shown to whoever approves attendance for them (team supervisor, HR, owner).
// Approve → it becomes their schedule. Reject → nothing changes; they see your note.
export default function ScheduleRequests({ onReviewed }) {
  const toast = useToast();
  const { data, loading, reload } = useApi('/api/attendance/schedule-requests');
  const [review, setReview] = useState(null); // { request, decision }

  const submit = async ({ decision, note }) => {
    try {
      await api(`/api/attendance/schedule-requests/${review.request.id}/review`, { method: 'PATCH', body: { decision, note } });
      toast.success(decision === 'approved' ? 'Schedule approved' : 'Schedule change rejected');
      reload();
      onReviewed?.();
    } catch (err) {
      toast.error(err.message);
      reload();
      throw err;
    }
  };

  if (loading) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  if (!data?.length) {
    return (
      <div className="card">
        <EmptyState icon={CalendarClock} title="No schedule changes to approve" text="When someone you approve attendance for asks to change their working days or hours, it shows here." />
      </div>
    );
  }

  return (
    <>
      <section className="card">
        <header className="card__header">
          <h2>Waiting for your decision <span className="att__count">{data.length}</span></h2>
        </header>
        <ul className="sreq">
          {data.map((r) => (
            <li key={r.id} className="sreq__item">
              <div className="person">
                <Avatar name={fullName(r)} src={r.photo_url} size={36} />
                <span>
                  <strong>{fullName(r)}</strong>
                  <span>{[r.job_title, `asked ${timeAgo(r.created_at)}`].filter(Boolean).join(' · ')}</span>
                </span>
              </div>

              <div className="sreq__change">
                <div className="sreq__from">
                  <span>Now{r.currentIsCompany ? ' (company)' : ''}</span>
                  <strong>{describeSchedule(r.current)}</strong>
                </div>
                <ArrowRight size={16} className="sreq__arrow" />
                <div className="sreq__to">
                  <span>Asks for{r.requestedIsCompany ? ' the company schedule' : ''}</span>
                  <strong>{describeSchedule(r.requested)}</strong>
                </div>
              </div>
              {r.note && <p className="sreq__note">“{r.note}”</p>}

              {r.can_decide ? (
                <div className="row-actions">
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => setReview({ request: r, decision: 'rejected' })}>
                    <X size={16} /> Reject
                  </button>
                  <button type="button" className="btn btn--success btn--sm" onClick={() => setReview({ request: r, decision: 'approved' })}>
                    <Check size={16} /> Approve
                  </button>
                </div>
              ) : (
                <p className="sreq__note">Their line manager decides this</p>
              )}
            </li>
          ))}
        </ul>
      </section>

      {review && (
        <ReviewModal
          title={review.decision === 'approved' ? 'Approve schedule' : 'Reject schedule change'}
          decision={review.decision}
          summary={
            review.decision === 'approved'
              ? `From now on ${review.request.first_name} works ${describeSchedule(review.request.requested)}. Attendance and lateness follow it.`
              : `${review.request.first_name} stays on ${describeSchedule(review.request.current)}. Add a note so they know why.`
          }
          onSubmit={submit}
          onClose={() => setReview(null)}
        />
      )}
    </>
  );
}
