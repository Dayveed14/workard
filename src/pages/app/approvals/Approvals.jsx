import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Clock, FileSearch, Inbox, Route, Users, X } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import Avatar from '../../../components/Avatar.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import ReviewModal from '../../../components/ReviewModal.jsx';
import TeamSchedule from '../../../components/TeamSchedule.jsx';
import TaxReliefProof from '../../../components/TaxReliefProof.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatDateTime } from '../../../utils/format.js';
import './Approvals.css';

// These can be approved or declined right here; the rest open their own page
const QUICK = ['leave', 'schedule', 'clock_in', 'loan_endorse', 'loan_approve', 'target', 'absence', 'tax_relief'];
const APPROVE_LABEL = { loan_endorse: 'Endorse' };
const DECLINE_LABEL = { loan_endorse: 'Don’t endorse' };

// How long it has waited: "3 hours", "2 days"
function waited(since) {
  const hours = Math.floor((Date.now() - new Date(String(since).replace(' ', 'T')).getTime()) / 3600000);
  if (hours < 1) return 'just now';
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

function ApprovalCard({ a, onDecide, onSeeTeam, onSeeProof }) {
  const hours = (Date.now() - new Date(String(a.assignedAt).replace(' ', 'T')).getTime()) / 3600000;
  return (
    <li className="apv__item">
      <Avatar name={a.subject || 'Someone'} src={a.subjectPhoto} size={40} />
      <div className="apv__main">
        <span className="apv__kind">{a.kindLabel}</span>
        <strong className="apv__title">{a.title}</strong>
        <span className="apv__meta">
          <span className={hours >= 24 ? 'apv__late' : ''}><Clock size={13} /> Waiting {waited(a.assignedAt)}</span>
          {a.level > 1 && <span className="apv__moved"><ArrowUpRight size={13} /> Moved up to you: not acted on for 3 days</span>}
          {a.approverType !== 'person' && <span>For {a.approver}</span>}
        </span>
      </div>
      <div className="apv__actions">
        {a.canAct && QUICK.includes(a.kind) ? (
          <>
            {a.kind === 'schedule' && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => onSeeTeam(a)}>
                <Users size={16} /> See team
              </button>
            )}
            {a.kind === 'tax_relief' && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => onSeeProof(a)}>
                <FileSearch size={16} /> See proof
              </button>
            )}
            <button type="button" className="btn btn--outline btn--sm" onClick={() => onDecide(a, 'rejected')}>
              <X size={16} /> {DECLINE_LABEL[a.kind] || 'Decline'}
            </button>
            <button type="button" className="btn btn--success btn--sm" onClick={() => onDecide(a, 'approved')}>
              <Check size={16} /> {APPROVE_LABEL[a.kind] || 'Approve'}
            </button>
          </>
        ) : (
          <Link to={a.link} className="btn btn--outline btn--sm">Open</Link>
        )}
      </div>
    </li>
  );
}

// "Who approves what for me", and the reminder rules
function MyMap() {
  const { data } = useApi('/api/approvals/map');
  if (!data) return null;
  return (
    <section className="card apv__map">
      <header className="card__header">
        <h2><Route size={18} /> Who approves what for you</h2>
      </header>
      {data.lineManager && (
        <p className="apv__manager">
          You report to <Link to={`/employees/${data.lineManager.id}`}><strong>{data.lineManager.name}</strong></Link>
          {data.lineManager.jobTitle && ` (${data.lineManager.jobTitle})`}.
        </p>
      )}
      <ul className="apv__steps">
        {data.steps.map((s) => (
          <li key={s.what}>
            <strong>{s.what}</strong>
            <span>{s.who}{s.then && <><br /><em>then</em> {s.then}</>}</span>
          </li>
        ))}
      </ul>
      {data.rules && (
        <ul className="apv__rules">
          {data.rules.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
    </section>
  );
}

export default function Approvals() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/api/approvals');
  const [deciding, setDeciding] = useState(null);
  const [teamFor, setTeamFor] = useState(null); // schedule change: everyone's schedule beside it
  const [proofFor, setProofFor] = useState(null); // tax relief claim: the document

  const submit = async ({ decision, note }) => {
    try {
      await api(`/api/approvals/${deciding.a.id}/decide`, { method: 'POST', body: { decision, note } });
      toast.success(decision === 'approved' ? (deciding.a.kind === 'loan_endorse' ? 'Endorsed: sent on to Finance' : 'Approved') : 'Declined');
      reload();
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  };

  const mine = data?.filter((a) => a.canAct) || [];

  return (
    <div className="apv">
      <PageHeader title="Approvals" subtitle="Everything waiting for your decision. After 24 hours the asker is told to call you; after 3 days it moves to the next person up and HR is told." />
      <div className="apv__grid">
        <section className="card">
          <header className="card__header"><h2><Inbox size={18} /> Waiting for you</h2></header>
          {loading && <div className="page-loader"><span className="page-loader__spinner" /></div>}
          {data && mine.length === 0 && <EmptyState icon={Check} title="You’re all caught up" text="Leave, schedule changes, loans and other requests that need you appear here." />}
          {mine.length > 0 && (
            <ul className="apv__list">
              {mine.map((a) => <ApprovalCard key={a.id} a={a} onDecide={(x, decision) => setDeciding({ a: x, decision })} onSeeTeam={setTeamFor} onSeeProof={setProofFor} />)}
            </ul>
          )}
        </section>
        <MyMap />
      </div>

      {teamFor && (
        <TeamSchedule
          approval={teamFor}
          onClose={() => setTeamFor(null)}
          onDecide={(x, decision) => {
            setTeamFor(null);
            setDeciding({ a: x, decision });
          }}
        />
      )}

      {proofFor && (
        <TaxReliefProof
          approval={proofFor}
          onClose={() => setProofFor(null)}
          onDecide={(x, decision) => {
            setProofFor(null);
            setDeciding({ a: x, decision });
          }}
        />
      )}

      {deciding && (
        <ReviewModal
          title={deciding.decision === 'approved' ? APPROVE_LABEL[deciding.a.kind] || 'Approve' : DECLINE_LABEL[deciding.a.kind] || 'Decline'}
          decision={deciding.decision}
          summary={`${deciding.a.title} · waiting since ${formatDateTime(deciding.a.assignedAt)}`}
          onSubmit={submit}
          onClose={() => setDeciding(null)}
        />
      )}
    </div>
  );
}
