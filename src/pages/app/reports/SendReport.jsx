import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Paperclip } from 'lucide-react';
import TaskPicker from './TaskPicker.jsx';
import PageHeader from '../../../components/PageHeader.jsx';
import BackLink from '../../../components/BackLink.jsx';
import Field from '../../../components/Field.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatDate, todayString } from '../../../utils/format.js';
import './SendReport.css';

// One question's input, by its type
function Answer({ field, value, onChange, error }) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const id = `answer-${field.id}`;

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      onChange(await api('/api/reports/files', { method: 'POST', formData }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  let input;
  if (field.type === 'long') input = <textarea id={id} className="field__input" rows={4} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  else if (field.type === 'number') input = <input id={id} type="number" inputMode="decimal" className="field__input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  else if (field.type === 'yesno')
    input = (
      <div className="send-report__choices" role="radiogroup">
        {['yes', 'no'].map((v) => (
          <label key={v} className={`send-report__choice ${value === v ? 'is-on' : ''}`}>
            <input type="radio" name={id} checked={value === v} onChange={() => onChange(v)} /> {v === 'yes' ? 'Yes' : 'No'}
          </label>
        ))}
      </div>
    );
  else if (field.type === 'choice')
    input = (
      <div className="send-report__choices" role="radiogroup">
        {field.options.map((o) => (
          <label key={o} className={`send-report__choice ${value === o ? 'is-on' : ''}`}>
            <input type="radio" name={id} checked={value === o} onChange={() => onChange(o)} /> {o}
          </label>
        ))}
      </div>
    );
  else if (field.type === 'file')
    input = (
      <div className="send-report__file">
        <label className="btn btn--outline btn--sm">
          <Paperclip size={16} /> {uploading ? 'Uploading…' : value?.name ? 'Change file' : 'Attach a file or photo'}
          <input id={id} type="file" hidden disabled={uploading} onChange={(e) => upload(e.target.files[0])} />
        </label>
        {value?.name && <span>{value.name}</span>}
      </div>
    );
  else if (field.type === 'tasks') input = <TaskPicker value={value} onChange={onChange} />;
  else input = <input id={id} className="field__input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;

  return (
    <Field label={field.label} name={id} optional={!field.required} error={error} hint={field.hint}>
      {input}
    </Field>
  );
}

// Fill in a report (today's, or a missed day up to a week back, which shows as late)
export default function SendReport() {
  const { formId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const date = params.get('date') || todayString();
  const { data: form, error } = useApi(`/api/reports/forms/${formId}`);
  const { data: mine } = useApi(`/api/reports/mine?month=${date.slice(0, 7)}`);
  const sent = mine?.submissions.find((s) => s.formId === Number(formId) && s.date === date);
  const { data: previous } = useApi(sent ? `/api/reports/${sent.id}` : null);
  const [answers, setAnswers] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const current = answers ?? previous?.answers ?? {};

  const send = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const saved = await api(`/api/reports/forms/${formId}/submit`, { method: 'POST', body: { date, answers: current } });
      toast.success(saved.is_late ? 'Report sent (marked late)' : 'Report sent. Thank you!');
      navigate(`/reports/${saved.id}`);
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <p className="muted">{error}</p>;
  if (!form) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  const isToday = date === todayString();

  return (
    <div className="send-report">
      <BackLink fallback="/reports" label="Reports" />
      <PageHeader title={form.title} subtitle={`${isToday ? 'Today' : formatDate(date)}${isToday ? '' : ' · sent late'}${form.description ? ` · ${form.description}` : ''}`} />
      {sent && <p className="send-report__note">You already sent this. Sending again replaces it.</p>}
      <form className="card send-report__form" onSubmit={send}>
        {errors.date && <p className="field__error">{errors.date}</p>}
        {form.fields.map((f) => (
          <Answer key={f.id} field={f} value={current[f.id]} error={errors[f.id]} onChange={(v) => setAnswers({ ...current, [f.id]: v })} />
        ))}
        <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Sending…' : sent ? 'Update report' : 'Send report'}</button>
      </form>
    </div>
  );
}
