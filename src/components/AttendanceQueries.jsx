import { useState } from 'react';
import { AlertTriangle, Check, Clock, MessageSquareWarning } from 'lucide-react';
import Modal from './Modal.jsx';
import Field from './Field.jsx';
import Avatar from './Avatar.jsx';
import Badge from './Badge.jsx';
import EmptyState from './EmptyState.jsx';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, formatDateTime, monthLabel } from '../utils/format.js';
import './AttendanceQueries.css';

// ============================================================
// ATTENDANCE QUERIES: no clock-in (2 hours after start) / no clock-out
//   The employee explains within 24 hours; their line manager decides.
//   No answer → an unexplained absence (line manager and HR are told).
// ============================================================

export const REASONS = {
  forgot: 'I was at work but forgot to clock in',
  away: 'I was working away from the office',
  sick: 'I was sick / had an emergency',
  others: 'Something else',
};
export const QUERY_STATUS = {
  waiting: ['amber', 'Waiting for an answer'],
  explained: ['blue', 'With the line manager'],
  unexplained: ['red', 'Unexplained'],
  approved: ['green', 'Accepted'],
  rejected: ['red', 'Not accepted'],
};
export const QUERY_OUTCOME = { present: 'Counted as present', leave: 'Recorded as leave', absent: 'Counted as absent' };
const what = (q) => (q.kind === 'no_clock_out' ? `No clock-out on ${formatDate(q.workDate)}` : `No clock-in on ${formatDate(q.workDate)}`);

// The employee's answer
function ExplainModal({ q, onClose, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [leftAt, setLeftAt] = useState('');
  const [explanation, setExplanation] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await api(`/api/attendance/queries/${q.id}/explain`, { method: 'POST', body: { reason: reason || undefined, leftAt: leftAt || undefined, explanation: explanation || undefined } });
      toast.success('Sent to your line manager');
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };
  const ready = q.kind === 'no_clock_in' ? Boolean(reason) && (reason !== 'others' || explanation.trim().length >= 5) : Boolean(leftAt);
  return (
    <Modal
      title={what(q)}
      size="sm"
      onClose={onClose}
      footer={<button type="button" className="btn btn--primary" disabled={!ready || busy} onClick={send}>Send to my line manager</button>}
    >
      <div className="form form--flush">
        {q.kind === 'no_clock_in' ? (
          <div className="attq__reasons" role="radiogroup" aria-label="What happened">
            {Object.entries(REASONS).map(([k, label]) => (
              <label key={k} className={`attq__reason ${reason === k ? 'is-on' : ''}`}>
                <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} />
                {label}
              </label>
            ))}
          </div>
        ) : (
          <Field label="What time did you leave?" name="leftAt" hint={`You clocked in at ${String(q.clockInAt).slice(11, 16)}`}>
            <input id="leftAt" type="time" className="field__input" value={leftAt} onChange={(e) => setLeftAt(e.target.value)} />
          </Field>
        )}
        <Field
          label={reason === 'others' ? 'What happened' : 'Anything to add'}
          name="explanation"
          optional={reason !== 'others'}
          hint={reason === 'sick' ? 'Your line manager can record it as sick leave' : reason === 'others' ? 'Your line manager reads this to decide' : undefined}
        >
          <textarea id="explanation" rows={3} className="field__input" maxLength={1000} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </Field>
        <p className="muted">Answer by {formatDateTime(q.explainBy)}. After that it counts as an unexplained absence.</p>
      </div>
    </Modal>
  );
}

// "You didn't clock in on …" at the top of My attendance
export function QueryBanner() {
  const { data, reload } = useApi('/api/attendance/queries/mine');
  const [open, setOpen] = useState(null);
  const waiting = (data || []).filter((q) => q.status === 'waiting');
  if (!waiting.length) return null;
  return (
    <>
      {waiting.map((q) => (
        <div key={q.id} className="attq__banner">
          <MessageSquareWarning size={20} />
          <span>
            <strong>{what(q)}.</strong> {q.kind === 'no_clock_out' ? 'Tell us what time you left' : 'Please tell us why'} by {formatDateTime(q.explainBy)}.
          </span>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setOpen(q)}>Explain</button>
        </div>
      ))}
      {open && <ExplainModal q={open} onClose={() => setOpen(null)} onDone={reload} />}
    </>
  );
}

// The line manager's decision
function DecideModal({ q, onClose, onDone }) {
  const toast = useToast();
  const { data: structure } = useApi(q.kind === 'no_clock_in' ? '/api/organization/structure' : null);
  const types = structure?.leaveTypes;
  const [decision, setDecision] = useState(q.kind === 'no_clock_out' ? 'approved' : q.reason === 'sick' ? 'leave' : 'present');
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api(`/api/attendance/queries/${q.id}/decision`, { method: 'PATCH', body: { decision, leaveTypeId: leaveTypeId || undefined, note: note || undefined } });
      toast.success('Decided');
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };
  const options =
    q.kind === 'no_clock_in'
      ? [['present', 'Present', 'A clock-in is recorded at their start time'], ['leave', 'Leave', 'A day of leave is recorded (from their balance)'], ['absent', 'Absent', 'Counts as an absence']]
      : [['approved', `Accept ${q.leftAt}`, 'Recorded as their clock-out'], ['rejected', 'Don’t accept', 'Their clock-out stays empty']];
  const activeTypes = (types || []).filter((t) => t.is_active);
  return (
    <Modal title={`${q.name}: ${what(q)}`} size="sm" onClose={onClose} footer={<button type="button" className="btn btn--primary" disabled={busy} onClick={save}>Save decision</button>}>
      <div className="form form--flush">
        <p className="attq__said">
          {q.reasonLabel && <strong>“{q.reasonLabel}”</strong>}
          {q.leftAt && <strong>Says they left at {q.leftAt}</strong>}
          {q.explanation && <span>{q.explanation}</span>}
        </p>
        <div className="attq__reasons" role="radiogroup" aria-label="Decision">
          {options.map(([v, label, hint]) => (
            <label key={v} className={`attq__reason ${decision === v ? 'is-on' : ''}`}>
              <input type="radio" name="decision" value={v} checked={decision === v} onChange={() => setDecision(v)} />
              <span><strong>{label}</strong><em>{hint}</em></span>
            </label>
          ))}
        </div>
        {decision === 'leave' && (
          <Field label="Type of leave" name="leaveTypeId" optional hint="Empty: sick leave">
            <select id="leaveTypeId" className="field__input" value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)}>
              <option value="">Sick leave</option>
              {activeTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Note" name="note" optional>
          <input id="note" className="field__input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function QueryRow({ q, showPerson, onExplain, onDecide }) {
  const [tone, label] = QUERY_STATUS[q.status] || ['gray', q.status];
  return (
    <li className="attq__row">
      {showPerson && <Avatar name={q.name} src={q.photoUrl} size={36} />}
      <div className="attq__main">
        {showPerson && <strong>{q.name}</strong>}
        <span className="attq__what">{q.kind === 'no_clock_out' ? <Clock size={14} /> : <AlertTriangle size={14} />} {what(q)}</span>
        {(q.reasonLabel || q.leftAt || q.explanation) && (
          <span className="attq__said">
            {q.reasonLabel && `“${q.reasonLabel}”`}
            {q.leftAt && `Left at ${q.leftAt}`}
            {q.explanation && ` · ${q.explanation}`}
          </span>
        )}
        {q.outcome && q.status !== 'unexplained' && <span className="muted">{QUERY_OUTCOME[q.outcome]}{q.decidedBy ? ` · ${q.decidedBy}` : ''}{q.decisionNote ? `: ${q.decisionNote}` : ''}</span>}
        {q.status === 'waiting' && <span className="muted">Answer by {formatDateTime(q.explainBy)}</span>}
      </div>
      <Badge tone={tone}>{label}</Badge>
      {onExplain && q.status === 'waiting' && <button type="button" className="btn btn--primary btn--sm" onClick={() => onExplain(q)}>Explain</button>}
      {q.canDecide && q.status === 'explained' && <button type="button" className="btn btn--primary btn--sm" onClick={() => onDecide(q)}>Decide</button>}
    </li>
  );
}

// The "Queries" tab: mine, and (for managers / HR) the team's
export function QueriesTab({ showTeam, onChanged }) {
  const mine = useApi('/api/attendance/queries/mine');
  const [status, setStatus] = useState('open');
  const team = useApi(showTeam ? `/api/attendance/queries?status=${status}` : null);
  const [explaining, setExplaining] = useState(null);
  const [deciding, setDeciding] = useState(null);
  const refresh = () => {
    mine.reload();
    team.reload?.();
    onChanged?.();
  };
  return (
    <>
      {showTeam && (
        <section className="card attq__card">
          <header className="card__header">
            <h2>Team</h2>
            <select className="field__input attq__filter" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Show">
              <option value="open">Open</option>
              <option value="unexplained">Unexplained</option>
              <option value="approved">Accepted</option>
              <option value="rejected">Not accepted</option>
              <option value="">All</option>
            </select>
          </header>
          {team.data?.length === 0 && <p className="muted attq__empty">Nothing here.</p>}
          <ul className="attq__list">
            {(team.data || []).map((q) => <QueryRow key={q.id} q={q} showPerson onDecide={setDeciding} />)}
          </ul>
        </section>
      )}
      <section className="card attq__card">
        <header className="card__header"><h2>Mine</h2></header>
        {mine.data?.length === 0 && <EmptyState icon={Check} title="No queries" text="If you don’t clock in (or out) on a working day, you’ll be asked about it here." />}
        <ul className="attq__list">
          {(mine.data || []).map((q) => <QueryRow key={q.id} q={q} onExplain={setExplaining} />)}
        </ul>
      </section>
      {explaining && <ExplainModal q={explaining} onClose={() => setExplaining(null)} onDone={refresh} />}
      {deciding && <DecideModal q={deciding} onClose={() => setDeciding(null)} onDone={refresh} />}
    </>
  );
}

// HR: repeated absences or lateness this month
export function ConcernsTab() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const { data, loading } = useApi(`/api/attendance/concerns?month=${month}`);
  return (
    <section className="card attq__card">
      <header className="card__header">
        <div>
          <h2>Attendance concerns</h2>
          {data && <span className="muted">Flagged at {data.limits.absences}+ unexplained or refused absences, or {data.limits.late}+ late days, in {monthLabel(month)}</span>}
        </div>
        <input type="month" className="field__input attq__filter" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />
      </header>
      {loading && <div className="page-loader"><span className="page-loader__spinner" /></div>}
      {data && !data.people.length && <EmptyState icon={Check} title="No attendance concerns" text="Nobody missed a day without a good reason this month." />}
      {data?.people.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Person</th><th>Unexplained</th><th>Not accepted</th><th>Late days</th><th>Queries</th><th /></tr>
            </thead>
            <tbody>
              {data.people.map((p) => (
                <tr key={p.employeeId} className={p.concern ? 'attq__concern' : ''}>
                  <td>
                    <span className="attq__person">
                      <Avatar name={p.name} src={p.photoUrl} size={30} />
                      <span><strong>{p.name}</strong><span className="muted">{[p.jobTitle, p.department].filter(Boolean).join(' · ')}</span></span>
                    </span>
                  </td>
                  <td>{p.unexplained}</td>
                  <td>{p.absent}</td>
                  <td>{p.late}</td>
                  <td>{p.queries}</td>
                  <td>{p.concern && <Badge tone="red">Concern</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
