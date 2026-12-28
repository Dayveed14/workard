import { useState } from 'react';
import { FileText, Paperclip, Plus, ReceiptText } from 'lucide-react';
import Modal from './Modal.jsx';
import Field from './Field.jsx';
import Badge from './Badge.jsx';
import EmptyState from './EmptyState.jsx';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney, formatDate } from '../utils/format.js';
import { RELIEF_KINDS, RELIEF_STATUS } from '../utils/payroll.js';
import './TaxReliefs.css';

// Tax reliefs (rent, life insurance, mortgage interest): each needs proof and Finance's approval.
// Approved reliefs lower PAYE from the next payroll (the whole year's share is caught up then).
//   <TaxReliefs mine />                       My payslips: claim for yourself
//   <TaxReliefs employeeId={7} canClaim />    Employee → Pay tab (payroll staff)
export default function TaxReliefs({ employeeId, mine = false, canClaim = true }) {
  const url = mine ? '/api/tax-reliefs/mine' : `/api/tax-reliefs/employee/${employeeId}`;
  const { data: claims, loading, reload } = useApi(url);
  const toast = useToast();
  const [claiming, setClaiming] = useState(false);

  const withdraw = async (c) => {
    try {
      await api(`/api/tax-reliefs/${c.id}/cancel`, { method: 'POST' });
      toast.success('Claim withdrawn');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <section className="card reliefs">
      <header className="card__header reliefs__head">
        <h2><ReceiptText size={18} /> Tax reliefs</h2>
        {canClaim && (
          <button type="button" className="btn btn--outline btn--sm" onClick={() => setClaiming(true)}>
            <Plus size={16} /> Claim a relief
          </button>
        )}
      </header>
      <p className="reliefs__intro muted">
        Rent (20% of the rent, up to ₦500,000), life insurance premiums and mortgage interest on the home you live in lower PAYE, with proof.
        Finance checks each claim; once approved it counts from the next payroll.
      </p>
      {loading && <div className="page-loader"><span className="page-loader__spinner" /></div>}
      {claims && claims.length === 0 && <EmptyState icon={ReceiptText} title="No reliefs claimed" text={mine ? 'Paying rent? Claim rent relief with your tenancy agreement or receipt.' : 'Nothing claimed yet.'} />}
      {claims?.length > 0 && (
        <ul className="reliefs__list">
          {claims.map((c) => {
            const [tone, label] = RELIEF_STATUS[c.status] || ['gray', c.status];
            return (
              <li key={c.id} className="reliefs__item">
                <div className="reliefs__what">
                  <strong>{c.kindLabel} · {c.year}</strong>
                  <span className="muted">
                    Paid {formatMoney(c.amountKobo)} · relief {formatMoney(c.reliefKobo)}
                  </span>
                  <a href={c.file.url} target="_blank" rel="noreferrer" className="reliefs__file"><Paperclip size={14} /> {c.file.name}</a>
                  {c.status === 'rejected' && c.decisionNote && <span className="reliefs__note">“{c.decisionNote}”</span>}
                </div>
                <div className="reliefs__status">
                  <Badge tone={tone}>{label}</Badge>
                  {c.decidedAt && c.status !== 'cancelled' && <span className="muted">{formatDate(c.decidedAt)}{c.decidedBy && ` · ${c.decidedBy}`}</span>}
                  {c.status === 'pending' && canClaim && (
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => withdraw(c)}>Withdraw</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {claiming && <ClaimModal url={url} onClose={() => setClaiming(false)} onDone={() => { setClaiming(false); reload(); }} />}
    </section>
  );
}

function ClaimModal({ url, onClose, onDone }) {
  const toast = useToast();
  const thisYear = new Date().getFullYear();
  const [form, setForm] = useState({ kind: 'rent', year: thisYear, amount: '', note: '' });
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const kind = RELIEF_KINDS[form.kind];
  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const years = [thisYear, thisYear - 1].filter((y) => y >= 2026);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);
      await api(url, { method: 'POST', formData: fd });
      toast.success('Claim sent to Finance');
      onDone();
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Claim a tax relief"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="relief-form" className="btn btn--primary" disabled={busy || !file || !form.amount}>{busy ? 'Sending…' : 'Send to Finance'}</button>
        </>
      }
    >
      <form id="relief-form" className="form" onSubmit={submit}>
        <div className="form__row">
          <Field label="Relief" name="kind" error={errors.kind}>
            <select id="kind" name="kind" className="field__input" value={form.kind} onChange={set}>
              {Object.entries(RELIEF_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="Tax year" name="year" error={errors.year}>
            <select id="year" name="year" className="field__input" value={form.year} onChange={set}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </Field>
        </div>
        <Field label={`${kind.paid} (₦)`} name="amount" error={errors.amount} hint={`Relief: ${kind.rule}.`}>
          <input id="amount" name="amount" type="number" min="0" step="0.01" className="field__input" value={form.amount} onChange={set} placeholder="0.00" />
        </Field>
        <Field label="Proof" name="file" error={errors.file} hint={`Your ${kind.proof} (PDF or photo).`}>
          <label className="reliefs__pick">
            <FileText size={16} /> {file ? file.name : 'Choose file'}
            <input id="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden onChange={(e) => setFile(e.target.files[0] || null)} />
          </label>
        </Field>
        <Field label="Note" name="note" optional error={errors.note}>
          <input id="note" name="note" className="field__input" maxLength={500} value={form.note} onChange={set} placeholder="e.g. Flat in Yaba, Jan–Dec" />
        </Field>
      </form>
    </Modal>
  );
}
