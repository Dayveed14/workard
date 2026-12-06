import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flag, Mic, PhoneIncoming, PhoneMissed, PhoneOutgoing, Search, Star } from 'lucide-react';
import Badge from '../../../components/Badge.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import { toQuery } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { formatDateTime, formatMoney } from '../../../utils/format.js';
import { CALL_STATUS, duration, otherParty, showNumber } from './phoneFormat.js';
import './CallLog.css';

const DirectionIcon = ({ call }) => {
  if (call.direction === 'outbound') return <PhoneOutgoing size={16} className="call-log__dir call-log__dir--out" aria-label="Outgoing" />;
  if (['missed', 'voicemail'].includes(call.status)) return <PhoneMissed size={16} className="call-log__dir call-log__dir--missed" aria-label="Missed" />;
  return <PhoneIncoming size={16} className="call-log__dir call-log__dir--in" aria-label="Incoming" />;
};

// The call log: every call this person may see (their own, their team's, or all), newest first
export default function CallLog({ phone, reloadKey, customerId, compact = false }) {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ view: 'all', direction: '', status: '', flagged: '', q: '', page: 1 });
  const [words, setWords] = useState('');
  const query = customerId ? { customerId, page: filters.page, limit: 10 } : filters;
  const { data, loading, reload } = useApi(`/api/phone/calls${toQuery(query)}`);
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v, page: 1 }));
  useEffect(() => {
    if (reloadKey) reload();
  }, [reloadKey, reload]);

  return (
    <section className={compact ? 'call-log call-log--compact' : 'call-log'}>
      {!compact && data?.summary && (
        <div className="call-log__summary">
          <div><strong>{data.summary.calls}</strong><span>calls this month</span></div>
          <div><strong>{data.summary.outbound}</strong><span>outgoing</span></div>
          <div><strong>{data.summary.inbound}</strong><span>incoming</span></div>
          <div><strong className={data.summary.missed ? 'is-red' : ''}>{data.summary.missed}</strong><span>missed</span></div>
          <div><strong>{data.summary.minutes}</strong><span>minutes</span></div>
          {phone?.isOwner && <div><strong>{formatMoney(data.summary.spent_kobo, { decimals: false })}</strong><span>spent on calls</span></div>}
        </div>
      )}

      {!compact && (
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); set('q', words.trim()); }}>
          <select className="field__input" value={filters.view} onChange={(e) => set('view', e.target.value)} aria-label="Whose calls">
            <option value="all">All calls I can see</option>
            <option value="mine">My calls</option>
          </select>
          <select className="field__input" value={filters.direction} onChange={(e) => set('direction', e.target.value)} aria-label="Direction">
            <option value="">In & out</option>
            <option value="outbound">Outgoing</option>
            <option value="inbound">Incoming</option>
          </select>
          <select className="field__input" value={filters.status} onChange={(e) => set('status', e.target.value)} aria-label="Result">
            <option value="">Any result</option>
            <option value="completed">Answered</option>
            <option value="missed">Missed / not answered</option>
            <option value="voicemail">Voicemail</option>
          </select>
          <label className="call-log__flag-filter">
            <input type="checkbox" checked={filters.flagged === 'true'} onChange={(e) => set('flagged', e.target.checked ? 'true' : '')} /> Flagged
          </label>
          <input className="field__input toolbar__search" placeholder="Number, customer, staff or notes" value={words} onChange={(e) => setWords(e.target.value)} onBlur={() => set('q', words.trim())} aria-label="Search calls" />
          <button type="submit" className="btn btn--outline" aria-label="Search"><Search size={18} /></button>
        </form>
      )}

      <div className="card">
        {loading && !data && <div className="page-loader"><span className="page-loader__spinner" /></div>}
        {data?.calls.length === 0 && <EmptyState icon={PhoneOutgoing} title="No calls yet" text={compact ? 'Calls with this customer will show here.' : 'Calls you make and take show up here, with recordings and notes.'} />}
        {data?.calls.length > 0 && (
          <ul className="call-log__list">
            {data.calls.map((c) => (
              <li key={c.id} onClick={() => navigate(`/phone/calls/${c.id}`)}>
                <DirectionIcon call={c} />
                <div className="call-log__who">
                  <strong>{otherParty(c)}</strong>
                  <span className="muted">
                    {c.customer_name && `${showNumber(c.direction === 'outbound' ? c.to_number : c.from_number)} · `}
                    {c.first_name ? `${c.first_name} ${c.last_name}` : 'Not answered'}
                  </span>
                </div>
                <div className="call-log__marks">
                  {c.recording_url && <Mic size={14} aria-label="Recorded" />}
                  {c.flagged && <Flag size={14} className="is-red" aria-label="Flagged" />}
                  {c.review_score && <span className="call-log__score"><Star size={13} /> {c.review_score}</span>}
                </div>
                <Badge tone={CALL_STATUS[c.status]?.tone}>{CALL_STATUS[c.status]?.label || c.status}</Badge>
                <span className="call-log__time">
                  {formatDateTime(c.started_at)}
                  <small>{c.duration_sec ? duration(c.duration_sec) : ''}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
        {data?.pages > 1 && (
          <div className="pagination">
            <span>Page {data.page} of {data.pages} · {data.total} calls</span>
            <div>
              <button type="button" className="btn btn--outline btn--sm" disabled={data.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>Previous</button>
              <button type="button" className="btn btn--outline btn--sm" disabled={data.page >= data.pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>Next</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
