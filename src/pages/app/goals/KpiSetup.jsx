import { useState } from 'react';
import { AlertCircle, Lightbulb, Pencil, Plus, Trash2 } from 'lucide-react';
import Modal from '../../../components/Modal.jsx';
import Field from '../../../components/Field.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatGoal, DIRECTION_LABELS, KIND_LABELS } from './goalBits.js';

const EMPTY = { name: '', description: '', unit: '', direction: 'up', kind: 'total', yearlyTarget: '', weight: '' };

function KpiModal({ year, department, kpi, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(
    kpi?.id
      ? { name: kpi.name, description: kpi.description || '', unit: kpi.unit || '', direction: kpi.direction, kind: kpi.kind, yearlyTarget: kpi.yearly_target, weight: kpi.weight }
      : { ...EMPTY, ...kpi }
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setFormError('');
    try {
      const body = { ...form, year, departmentId: department?.id || null };
      await api(kpi?.id ? `/api/goals/kpis/${kpi.id}` : '/api/goals/kpis', { method: kpi?.id ? 'PUT' : 'POST', body });
      toast.success('KPI saved');
      onSaved();
      onClose();
    } catch (err) {
      setErrors(err.errors || {});
      setFormError(err.message);
      setBusy(false);
    }
  };

  const input = (name, label, props = {}, optional = false, hint) => (
    <Field label={label} name={name} error={errors[name]} optional={optional} hint={hint}>
      <input id={name} name={name} className="field__input" value={form[name]} onChange={onChange} {...props} />
    </Field>
  );

  return (
    <Modal
      title={`${kpi?.id ? 'Edit' : 'Add'} KPI · ${department?.name || 'Everyone'} · ${year}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn--primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save KPI'}</button>
        </>
      }
    >
      <div className="form form--flush">
        {formError && <div className="form__alert"><AlertCircle size={18} /> {formError}</div>}
        {input('name', 'KPI', { placeholder: 'e.g. Revenue closed', maxLength: 120 })}
        {input('description', 'How it’s measured', { maxLength: 255 }, true)}
        <div className="form__row">
          <Field label="Better when it’s…" name="direction">
            <select id="direction" name="direction" className="field__input" value={form.direction} onChange={onChange}>
              {Object.entries(DIRECTION_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Target is…" name="kind">
            <select id="kind" name="kind" className="field__input" value={form.kind} onChange={onChange}>
              {Object.entries(KIND_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
        </div>
        <div className="form__row form__row--3">
          {input('yearlyTarget', form.kind === 'rate' ? 'Target each period' : `Target for ${year}`, { type: 'number', min: 0, step: 'any' })}
          {input('unit', 'Unit', { placeholder: '₦, %, customers', maxLength: 20 }, true)}
          {input('weight', 'Weight', { type: 'number', min: 1, max: 100 }, false, 'How much it counts')}
        </div>
      </div>
    </Modal>
  );
}

// One department (or "Everyone"): its KPIs, the weight total, and suggestions to add
function Block({ year, title, subtitle, department, kpis, suggestions, weightTotal, canEdit, onEdit, onDelete }) {
  return (
    <section className="card kpis__block">
      <header className="card__header">
        <div>
          <h2>{title}</h2>
          {subtitle && <span className="muted">{subtitle}</span>}
        </div>
        {weightTotal !== undefined && (
          <span className={`kpis__weight ${weightTotal === 100 ? 'is-ok' : 'is-off'}`} title="This department’s KPIs + the company-wide ones">
            Weights: {weightTotal}{weightTotal === 100 ? '' : ' (aim for 100)'}
          </span>
        )}
        {canEdit && <button type="button" className="btn btn--primary btn--sm" onClick={() => onEdit(department, {})}><Plus size={16} /> Add KPI</button>}
      </header>
      {kpis.length === 0 ? (
        <p className="kpis__empty muted">No KPIs for {year} yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>KPI</th><th>Target</th><th>Weight</th><th /></tr></thead>
            <tbody>
              {kpis.map((k) => (
                <tr key={k.id}>
                  <td>
                    <strong>{k.name}</strong>
                    <span className="kpis__sub">{DIRECTION_LABELS[k.direction]}{k.description ? ` · ${k.description}` : ''}</span>
                  </td>
                  <td>{k.direction === 'down' ? 'At most ' : ''}{formatGoal(k.yearly_target, k.unit)} <span className="muted">{k.kind === 'rate' ? 'each period' : 'a year'}</span></td>
                  <td>{k.weight}</td>
                  <td className="row-actions">
                    {canEdit && (
                      <>
                        <button type="button" className="icon-btn" onClick={() => onEdit(department, k)} aria-label="Edit"><Pencil size={16} /></button>
                        <button type="button" className="icon-btn" onClick={() => onDelete(k)} aria-label="Delete"><Trash2 size={16} /></button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canEdit && suggestions.length > 0 && (
        <div className="kpis__suggest">
          <span><Lightbulb size={14} /> Suggested</span>
          {suggestions.slice(0, 8).map((s) => (
            <button key={s.name} type="button" className="kpis__chip" onClick={() => onEdit(department, { ...s, description: s.description || '' })} title={s.description}>
              <Plus size={12} /> {s.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

// HR: each department's KPIs for the year
export default function KpiSetup({ year }) {
  const toast = useToast();
  const { data, loading, reload } = useApi(`/api/goals/kpis?year=${year}`);
  const [editing, setEditing] = useState(null);

  if (loading && !data) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  if (!data) return null;

  const remove = async (k) => {
    if (!window.confirm(`Delete “${k.name}”? Reviews already started keep their copy.`)) return;
    try {
      await api(`/api/goals/kpis/${k.id}`, { method: 'DELETE' });
      toast.success('KPI deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const edit = (department, kpi) => setEditing({ department, kpi });

  return (
    <>
      <p className="goals__note">
        Each KPI has a yearly target and a weight. Targets are split into {data.frequency === 'quarterly' ? '4 quarters' : '12 months'} (Settings → Reviews);
        people who join mid-year get a share. Results are {data.kpiWeight}% of a review’s score, behaviours {100 - data.kpiWeight}%.
      </p>
      <Block
        year={year}
        title="Everyone"
        subtitle="Company-wide KPIs: every department is measured on these too"
        department={null}
        kpis={data.companyWide.kpis}
        suggestions={data.companyWide.suggestions.filter((s) => !data.companyWide.kpis.some((k) => k.name === s.name))}
        canEdit={data.canEdit}
        onEdit={edit}
        onDelete={remove}
      />
      {data.departments.map((d) => (
        <Block
          key={d.id}
          year={year}
          title={d.name}
          subtitle={[`${d.people} people`, d.headName && `Head: ${d.headName}`].filter(Boolean).join(' · ')}
          department={d}
          kpis={d.kpis}
          suggestions={d.suggestions}
          weightTotal={d.weightTotal}
          canEdit={data.canEdit}
          onEdit={edit}
          onDelete={remove}
        />
      ))}
      {editing && <KpiModal year={year} {...editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}
