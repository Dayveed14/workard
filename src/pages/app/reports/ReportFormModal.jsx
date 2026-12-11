import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import Modal from '../../../components/Modal.jsx';
import Field from '../../../components/Field.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { WEEKDAYS } from '../../../utils/format.js';
import { FIELD_TYPES } from './reportFields.js';
import './ReportFormModal.css';

const newId = () => `q${Math.random().toString(36).slice(2, 8)}`;
const blankQuestion = () => ({ id: newId(), label: '', type: 'short', required: false, options: [] });

// A ready-made start, so the owner doesn't face an empty form
const STARTER = [
  { id: 'done', label: 'What did you work on today?', type: 'long', required: true, options: [] },
  { id: 'tasks', label: 'Tasks you worked on', type: 'tasks', required: false, options: [] },
  { id: 'results', label: 'Results (sales, customers, jobs done…)', type: 'long', required: false, options: [] },
  { id: 'problems', label: 'Any problems or help needed?', type: 'long', required: false, options: [] },
  { id: 'tomorrow', label: 'Plan for tomorrow', type: 'short', required: false, options: [] },
];

// Build or edit a report form: its questions, who it's for and how often
export default function ReportFormModal({ form, onClose, onSaved }) {
  const toast = useToast();
  const { data: structure } = useApi('/api/organization/structure');
  const [values, setValues] = useState(() => ({
    title: form?.title || '',
    description: form?.description || '',
    frequency: form?.frequency || 'daily',
    weekday: form?.weekday || 5,
    audience: form?.audience || 'all',
    departmentIds: form?.department_ids || [],
    isActive: form ? Boolean(form.is_active) : true,
    fields: form?.fields || STARTER,
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }));

  const setQuestion = (i, changes) => set('fields', values.fields.map((q, n) => (n === i ? { ...q, ...changes } : q)));
  const move = (i, by) => {
    const list = [...values.fields];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    set('fields', list);
  };
  const toggleDept = (id) =>
    set('departmentIds', values.departmentIds.includes(id) ? values.departmentIds.filter((d) => d !== id) : [...values.departmentIds, id]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const body = {
      ...values,
      weekday: values.frequency === 'weekly' ? Number(values.weekday) : undefined,
      fields: values.fields.map((q) => ({ ...q, options: q.type === 'choice' ? q.options.filter((o) => o.trim()) : [] })),
    };
    if (!form) delete body.isActive;
    try {
      await api(form ? `/api/reports/forms/${form.id}` : '/api/reports/forms', { method: form ? 'PUT' : 'POST', body });
      toast.success(form ? 'Report form saved' : 'Report form created. Everyone it’s for has been told.');
      onSaved();
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={form ? 'Edit report form' : 'New report form'}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" form="report-form" className="btn btn--primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </>
      }
    >
      <form id="report-form" className="rform" onSubmit={save}>
        <Field label="Report name" name="title" error={errors.title}>
          <input id="title" className="field__input" value={values.title} onChange={(e) => set('title', e.target.value)} placeholder="Daily sales report" />
        </Field>
        <Field label="Note for staff" name="description" optional error={errors.description}>
          <input id="description" className="field__input" value={values.description} onChange={(e) => set('description', e.target.value)} placeholder="Send before you close each day" />
        </Field>

        <div className="form__row">
          <Field label="How often" name="frequency">
            <select id="frequency" className="field__input" value={values.frequency} onChange={(e) => set('frequency', e.target.value)}>
              <option value="daily">Each working day</option>
              <option value="weekly">Once a week</option>
            </select>
          </Field>
          {values.frequency === 'weekly' && (
            <Field label="On" name="weekday" error={errors.weekday}>
              <select id="weekday" className="field__input" value={values.weekday} onChange={(e) => set('weekday', e.target.value)}>
                {Object.entries(WEEKDAYS).map(([n, name]) => <option key={n} value={n}>{name}</option>)}
              </select>
            </Field>
          )}
        </div>
        <p className="field__hint rform__note">Working days follow each person’s attendance schedule. Nobody is asked on holidays or while on leave.</p>

        <Field label="Who fills it in" name="audience" error={errors.departmentIds}>
          <select id="audience" className="field__input" value={values.audience} onChange={(e) => set('audience', e.target.value)}>
            <option value="all">Everyone</option>
            <option value="departments">Some departments</option>
          </select>
        </Field>
        {values.audience === 'departments' && (
          <div className="rform__depts">
            {structure?.departments?.map((d) => (
              <label key={d.id} className="rform__check">
                <input type="checkbox" checked={values.departmentIds.includes(d.id)} onChange={() => toggleDept(d.id)} /> {d.name}
              </label>
            ))}
          </div>
        )}
        {form && (
          <label className="rform__check">
            <input type="checkbox" checked={values.isActive} onChange={(e) => set('isActive', e.target.checked)} /> Switched on (people are asked to fill it in)
          </label>
        )}

        <h3 className="rform__heading">Questions</h3>
        {errors.fields && <p className="field__error">{errors.fields}</p>}
        <ol className="rform__questions">
          {values.fields.map((q, i) => (
            <li key={q.id} className="rform__q">
              <div className="rform__q-main">
                <input className="field__input" value={q.label} onChange={(e) => setQuestion(i, { label: e.target.value })} placeholder="Question" aria-label={`Question ${i + 1}`} />
                <select className="field__input" value={q.type} onChange={(e) => setQuestion(i, { type: e.target.value })} aria-label="Answer type">
                  {Object.entries(FIELD_TYPES).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
                </select>
              </div>
              {q.type === 'choice' && (
                <input
                  className="field__input"
                  value={q.options.join(', ')}
                  onChange={(e) => setQuestion(i, { options: e.target.value.split(',').map((o) => o.trimStart()) })}
                  placeholder="Choices, separated by commas: Great, OK, Tough"
                  aria-label="Choices"
                />
              )}
              <div className="rform__q-actions">
                <label className="rform__check">
                  <input type="checkbox" checked={q.required} onChange={(e) => setQuestion(i, { required: e.target.checked })} /> Must answer
                </label>
                <button type="button" className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={16} /></button>
                <button type="button" className="icon-btn" disabled={i === values.fields.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={16} /></button>
                <button type="button" className="icon-btn" disabled={values.fields.length === 1} onClick={() => set('fields', values.fields.filter((_, n) => n !== i))} aria-label="Remove question"><Trash2 size={16} /></button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="btn btn--outline btn--sm" disabled={values.fields.length >= 30} onClick={() => set('fields', [...values.fields, blankQuestion()])}>
          <Plus size={16} /> Add a question
        </button>
      </form>
    </Modal>
  );
}
