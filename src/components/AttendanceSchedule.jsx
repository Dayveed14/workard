import { useEffect, useState } from 'react';
import { CalendarClock, Hourglass, Undo2, XCircle } from 'lucide-react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import './AttendanceSchedule.css';

// Working days are ISO weekdays: Monday = 1 … Sunday = 7
const DAYS = [
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
  { id: 7, label: 'Sun' },
];
const DEFAULT = { days: [1, 2, 3, 4, 5], start: '08:00', end: '17:00', graceMinutes: 15 };

// "Mon, Tue, Wed · 08:00–17:00"
export function describeSchedule(schedule) {
  if (!schedule) return '';
  const days = schedule.days.map((d) => DAYS[d - 1]?.label).join(', ');
  return `${days} · ${schedule.start}–${schedule.end}`;
}

// Two uses:
//   <AttendanceSchedule />          the company's default schedule (General settings, managers)
//   <AttendanceSchedule personal /> my own schedule (Attendance → My attendance).
//     A staff member's change goes to their supervisor / HR / owner for approval and only
//     takes effect once approved. The owner's own change applies at once.
export default function AttendanceSchedule({ personal = false }) {
  const toast = useToast();
  const { role } = useAuth();
  const endpoint = personal ? '/api/me/attendance/schedule' : '/api/organization/attendance-schedule';
  const { data, loading, reload } = useApi(endpoint);
  const [form, setForm] = useState(DEFAULT);
  const [note, setNote] = useState('');
  const [useDefault, setUseDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const needsApproval = personal && !role?.isOwner;

  // Start the form from: the change waiting for approval → my schedule → the company's
  useEffect(() => {
    if (!data) return;
    if (!personal) {
      setForm(data);
      return;
    }
    const pending = data.pending;
    setUseDefault(pending ? pending.useOrganizationDefault : !data.personal);
    setForm((pending && pending.schedule) || data.personal || data.organization || DEFAULT);
    setNote('');
  }, [data, personal]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleDay = (day) =>
    setForm((f) => ({ ...f, days: f.days.includes(day) ? f.days.filter((d) => d !== day) : [...f.days, day].sort((a, b) => a - b) }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = personal && useDefault ? { useOrganizationDefault: true, note } : { ...form, ...(personal ? { note } : {}) };
      const res = await api(endpoint, { method: 'PUT', body });
      toast.success(res.message || 'Work schedule saved');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    try {
      await api('/api/me/attendance/schedule/request', { method: 'DELETE' });
      toast.success('Request withdrawn');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const usingCompany = personal && !data?.personal;

  return (
    <form className="card sched" onSubmit={save}>
      <div className="card__header">
        <h2>{personal ? 'My work schedule' : 'Default work schedule'}</h2>
      </div>
      <div className="card__body form form--flush">
        {!personal && (
          <p className="muted">Everyone works these days and hours unless their own schedule has been approved.</p>
        )}

        {personal && data && (
          <>
            {/* What counts today */}
            <div className="sched__now">
              <CalendarClock size={18} />
              <div>
                <span>In use now{usingCompany ? ' (company schedule)' : ' (your own)'}</span>
                <strong>{describeSchedule(data.effective)}</strong>
              </div>
            </div>

            {data.pending && (
              <div className="sched__note sched__note--pending">
                <Hourglass size={16} />
                <div>
                  <strong>Waiting for approval</strong>
                  <p>{data.pending.useOrganizationDefault ? 'Go back to the company schedule' : describeSchedule(data.pending.schedule)}</p>
                  {data.pending.note && <p className="muted">“{data.pending.note}”</p>}
                </div>
                <button type="button" className="btn btn--ghost btn--sm" onClick={withdraw} disabled={busy}>
                  <Undo2 size={14} /> Withdraw
                </button>
              </div>
            )}

            {data.lastRejected && (
              <div className="sched__note sched__note--rejected">
                <XCircle size={16} />
                <div>
                  <strong>Your last change wasn’t approved{data.lastRejected.reviewedBy ? ` by ${data.lastRejected.reviewedBy}` : ''}</strong>
                  <p>{data.lastRejected.schedule ? describeSchedule(data.lastRejected.schedule) : 'Back to the company schedule'}</p>
                  {data.lastRejected.reviewNote && <p className="muted">“{data.lastRejected.reviewNote}”</p>}
                </div>
              </div>
            )}

            <label className="field">
              <span className="field__label">{data.pending ? 'Change your request' : 'I want to'}</span>
              <select className="field__input" value={useDefault ? 'default' : 'custom'} onChange={(e) => setUseDefault(e.target.value === 'default')}>
                <option value="default">Use the company schedule ({describeSchedule(data.organization)})</option>
                <option value="custom">Set my own days and hours</option>
              </select>
            </label>
          </>
        )}

        {(!personal || !useDefault) && (
          <>
            <div className="field">
              <span className="field__label">Working days</span>
              <div className="sched__days">
                {DAYS.map((d) => (
                  <label key={d.id} className={`sched__day${form.days.includes(d.id) ? ' is-on' : ''}`}>
                    <input type="checkbox" checked={form.days.includes(d.id)} onChange={() => toggleDay(d.id)} /> {d.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="form__row">
              <label className="field">
                <span className="field__label">Start time</span>
                <input className="field__input" type="time" value={form.start} onChange={(e) => set('start', e.target.value)} required />
              </label>
              <label className="field">
                <span className="field__label">End time</span>
                <input className="field__input" type="time" value={form.end} onChange={(e) => set('end', e.target.value)} required />
              </label>
            </div>
            <label className="field">
              <span className="field__label">Late after (minutes past start)</span>
              <input
                className="field__input"
                type="number"
                min="0"
                max="240"
                value={form.graceMinutes}
                onChange={(e) => set('graceMinutes', Number(e.target.value))}
              />
            </label>
          </>
        )}

        {needsApproval && (
          <label className="field">
            <span className="field__label">Reason for your supervisor (optional)</span>
            <input className="field__input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I work remotely Tue, Thu and Sat" />
          </label>
        )}

        <button className="btn btn--primary" type="submit" disabled={busy || loading}>
          {busy ? 'Saving…' : needsApproval ? 'Send for approval' : 'Save schedule'}
        </button>
        {needsApproval && <p className="muted sched__hint">Your supervisor, HR or the owner approves it. Until then your current schedule stays.</p>}
      </div>
    </form>
  );
}
