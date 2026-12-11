import { useState } from 'react';
import { AlertCircle, Pencil, Users } from 'lucide-react';
import Avatar from '../../../components/Avatar.jsx';
import Modal from '../../../components/Modal.jsx';
import Field from '../../../components/Field.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import GoalCard from './GoalCard.jsx';
import { formatGoal } from './goalBits.js';

// One person's own target for a KPI. Line manager → HR approves it. HR → applies now.
function TargetModal({ person, kpi, year, canApprove, onClose, onSaved }) {
  const toast = useToast();
  const [target, setTarget] = useState(kpi.ownTarget ? kpi.yearlyTarget : '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (value) => {
    setBusy(true);
    setError('');
    try {
      await api('/api/goals/targets', { method: 'PUT', body: { employeeId: person.id, kpiId: kpi.id, yearlyTarget: value, note } });
      toast.success(canApprove ? 'Target saved' : 'Sent to HR to approve');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.errors?.yearlyTarget || err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${person.name}: ${kpi.name}`}
      size="sm"
      onClose={onClose}
      footer={
        <>
          {kpi.ownTarget && <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => save(null)}>Use the department’s</button>}
          <button type="button" className="btn btn--primary" disabled={busy || target === ''} onClick={() => save(target)}>{canApprove ? 'Save' : 'Send to HR'}</button>
        </>
      }
    >
      <div className="form form--flush">
        {error && <div className="form__alert"><AlertCircle size={18} /> {error}</div>}
        <p className="muted">The department’s target for {year} is {formatGoal(kpi.departmentTarget, kpi.unit)}. {canApprove ? 'This applies straight away.' : 'HR approves it before it applies.'}</p>
        <Field label={`Their target for ${year}${kpi.unit ? ` (${kpi.unit})` : ''}`} name="target" hint={kpi.kind === 'rate' ? 'The same every period' : 'Split across the periods'}>
          <input id="target" type="number" min="0" step="any" className="field__input" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Field>
        {!canApprove && (
          <Field label="Why (for HR)" name="note" optional>
            <input id="note" className="field__input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Bigger territory than the rest of the team" />
          </Field>
        )}
      </div>
    </Modal>
  );
}

export default function TeamGoals({ year }) {
  const { data, loading, reload } = useApi(`/api/goals/team?year=${year}`);
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);

  if (loading && !data) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  if (!data?.people.length) return <EmptyState icon={Users} title="Nobody reports to you" text="When people report to you, their goals appear here." />;

  return (
    <>
      <ul className="goals__people">
        {data.people.map((p) => {
          const canEdit = data.canApprove || p.directReport;
          const pending = p.kpis.filter((k) => k.pending).length;
          return (
            <li key={p.id} className="card">
              <button type="button" className="goals__person" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                <Avatar name={p.name} src={p.photoUrl} size={36} />
                <span>
                  <strong>{p.name}</strong>
                  <span className="muted">{[p.jobTitle, p.department].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="goals__count">{p.kpis.length} KPI{p.kpis.length === 1 ? '' : 's'}{pending ? ` · ${pending} waiting for HR` : ''}</span>
              </button>
              {open === p.id && (
                <div className="goals__list goals__list--inner">
                  {p.kpis.length === 0 && <p className="muted">No KPIs for their department in {year} yet.</p>}
                  {p.kpis.map((k) => (
                    <GoalCard
                      key={k.id}
                      kpi={k}
                      year={year}
                      actions={canEdit && (
                        <button type="button" className="btn btn--outline btn--sm" onClick={() => setEditing({ person: p, kpi: k })}>
                          <Pencil size={14} /> {k.ownTarget ? 'Change their target' : 'Give them their own target'}
                        </button>
                      )}
                    />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {editing && <TargetModal {...editing} year={year} canApprove={data.canApprove} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}
