import { Check, ExternalLink, X } from 'lucide-react';
import Modal from './Modal.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatMoney, formatDateTime } from '../utils/format.js';
import { RELIEF_KINDS } from '../utils/payroll.js';
import './TaxReliefs.css';

// Approvals → a tax relief claim: what was claimed and the proof, before approving.
export default function TaxReliefProof({ approval, onClose, onDecide }) {
  const { data: c, loading, error } = useApi(`/api/tax-reliefs/${approval.entityId}`);
  const kind = c && RELIEF_KINDS[c.kind];

  const footer = (
    <>
      <button type="button" className="btn btn--ghost" onClick={onClose}>Close</button>
      <button type="button" className="btn btn--outline" onClick={() => onDecide(approval, 'rejected')}><X size={16} /> Decline</button>
      <button type="button" className="btn btn--success" onClick={() => onDecide(approval, 'approved')}><Check size={16} /> Approve</button>
    </>
  );

  return (
    <Modal title="Tax relief claim" onClose={onClose} footer={footer}>
      {loading && <div className="page-loader"><span className="page-loader__spinner" /></div>}
      {error && <p className="reliefs__note">{error}</p>}
      {c && (
        <div className="relief-proof">
          <dl>
            <dt>Employee</dt><dd>{c.employeeName}</dd>
            <dt>Relief</dt><dd>{c.kindLabel} for {c.year}</dd>
            <dt>{kind?.paid}</dt><dd>{formatMoney(c.amountKobo)}</dd>
            <dt>Relief allowed</dt><dd>{formatMoney(c.reliefKobo)} <span className="muted">({kind?.rule})</span></dd>
            {c.note && (<><dt>Note</dt><dd>{c.note}</dd></>)}
            <dt>Sent</dt><dd>{formatDateTime(c.createdAt)}{c.submittedBy && ` by ${c.submittedBy}`}</dd>
          </dl>
          <a className="btn btn--outline relief-proof__open" href={c.file.url} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Open the proof ({c.file.name})
          </a>
          <p className="muted" style={{ marginTop: 12 }}>
            Check the amount matches the {kind?.proof} and that it is for {c.year}. Once approved, PAYE is lowered from the next payroll.
          </p>
        </div>
      )}
    </Modal>
  );
}
