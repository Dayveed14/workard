import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../context/ToastContext.jsx';

const DAYS = [{ id: 1, label: 'Mon' }, { id: 2, label: 'Tue' }, { id: 3, label: 'Wed' }, { id: 4, label: 'Thu' }, { id: 5, label: 'Fri' }, { id: 6, label: 'Sat' }, { id: 7, label: 'Sun' }];
const DEFAULT = { days: [1, 2, 3, 4, 5], start: '08:00', end: '17:00', graceMinutes: 15 };

export default function AttendanceSchedule({ personal = false }) {
  const toast = useToast();
  const endpoint = personal ? '/api/me/attendance/schedule' : '/api/organization/attendance-schedule';
  const { data, loading, reload } = useApi(endpoint);
  const [form, setForm] = useState(DEFAULT);
  const [useDefault, setUseDefault] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    const schedule = personal ? data.personal : data;
    setUseDefault(personal && !schedule);
    setForm(schedule || data.organization || DEFAULT);
  }, [data, personal]);

  const toggleDay = (day) => setForm(f => ({ ...f, days: f.days.includes(day) ? f.days.filter(d => d !== day) : [...f.days, day].sort() }));
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(endpoint, { method: 'PUT', body: personal && useDefault ? { useOrganizationDefault: true } : form });
      toast.success(personal && useDefault ? 'Using organisation work schedule' : 'Work schedule saved');
      await reload();
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  return (
    <form className="card" onSubmit={save}>
      <div className="card__header"><h2>{personal ? 'My work schedule' : 'Default work schedule'}</h2></div>
      <div className="card__body form form--flush">
        {personal && <label className="field"><span className="field__label">Schedule preference</span><select className="field__input" value={useDefault ? 'default' : 'custom'} onChange={e => setUseDefault(e.target.value === 'default')}><option value="default">Use organisation default</option><option value="custom">Set my own schedule</option></select></label>}
        {(!personal || !useDefault) && <>
          <div className="field"><span className="field__label">Working days</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{DAYS.map(d => <label key={d.id} className="att__chip" style={{ cursor: 'pointer' }}><input type="checkbox" checked={form.days.includes(d.id)} onChange={() => toggleDay(d.id)} /> {d.label}</label>)}</div></div>
          <div className="form__row">
            <label className="field"><span className="field__label">Start time</span><input className="field__input" type="time" value={form.start} onChange={e => setForm(f => ({ ...f, start: e.target.value }))} required /></label>
            <label className="field"><span className="field__label">End time</span><input className="field__input" type="time" value={form.end} onChange={e => setForm(f => ({ ...f, end: e.target.value }))} required /></label>
          </div>
          <label className="field"><span className="field__label">Late grace period (minutes)</span><input className="field__input" type="number" min="0" max="240" value={form.graceMinutes} onChange={e => setForm(f => ({ ...f, graceMinutes: Number(e.target.value) }))} /></label>
        </>}
        {personal && data?.organization && <p className="muted">Organisation default: {data.organization.days.map(d => DAYS[d - 1]?.label).join(', ')} · {data.organization.start}–{data.organization.end}</p>}
        <button className="btn btn--primary" type="submit" disabled={busy || loading}>{busy ? 'Saving…' : 'Save schedule'}</button>
      </div>
    </form>
  );
}
