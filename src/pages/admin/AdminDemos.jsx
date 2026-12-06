import { useState } from 'react';
import { ChevronDown, Eye, Mail } from 'lucide-react';
import { ReplyModal, DemoHistory, DemoVideoSetting } from './AdminDemoReply.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Badge from '../../components/Badge.jsx';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../utils/format.js';

const STATUS = { new: { label: 'New', tone: 'blue' }, contacted: { label: 'Contacted', tone: 'amber' }, closed: { label: 'Closed', tone: 'gray' } };

// /admin/demos   "Book a demo" requests from the website
export default function AdminDemos() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const { data, setData } = useApi(`/api/admin/demos${status ? `?status=${status}` : ''}`);
  const [notes, setNotes] = useState({});
  const [replying, setReplying] = useState(null); // the request being emailed
  const [open, setOpen] = useState({}); // which requests show their history
  const [sent, setSent] = useState(0); // refreshes histories after sending
  const { data: video } = useApi(`/api/admin/demo-video?r=${sent}`);

  const update = async (d, body) => {
    try {
      const updated = await api(`/api/admin/demos/${d.id}`, { method: 'PATCH', body });
      setData(data.map((x) => (x.id === d.id ? updated : x)));
      toast.success('Saved');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Demo requests" subtitle="People who asked for a demo on the website. Every super admin is emailed when one comes in, and the person gets a confirmation." />
      <DemoVideoSetting />
      <div className="adm-toolbar">
        <div className="adm-chips">
          {[['', 'All'], ['new', 'New'], ['contacted', 'Contacted'], ['closed', 'Closed']].map(([v, l]) => (
            <button key={v} type="button" className={status === v ? 'is-on' : ''} onClick={() => setStatus(v)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="card">
        {!data ? <div className="page-loader"><span className="page-loader__spinner" /></div> : data.length === 0 ? <p className="adm-empty">No requests.</p> : (
          <ul className="adm-demos">
            {data.map((d) => (
              <li key={d.id}>
                <div className="adm-demos__who">
                  <strong>{d.full_name}</strong> <Badge tone={STATUS[d.status].tone}>{STATUS[d.status].label}</Badge>
                  <span className="adm-sub">
                    <a href={`mailto:${d.email}`}>{d.email}</a>{d.phone && <> · <a href={`tel:${d.phone}`}>{d.phone}</a></>} · {d.company || 'no company given'}{d.company_size && ` · ${d.company_size} staff`}
                  </span>
                  {d.message && <p className="adm-demos__msg">{d.message}</p>}
                  <span className="adm-sub">
                    {formatDateTime(d.created_at)}
                    {d.emails > 0 && ` · ${d.emails} email${d.emails === 1 ? '' : 's'} sent, last ${formatDateTime(d.lastEmailedAt)}`}
                  </span>
                  {d.lastWatchedAt && <span className="adm-watched"><Eye size={14} /> Watched the demo video {formatDateTime(d.lastWatchedAt)}</span>}
                  {d.emails > 0 && (
                    <button type="button" className="link-btn adm-history-toggle" onClick={() => setOpen({ ...open, [d.id]: !open[d.id] })}>
                      <ChevronDown size={14} className={open[d.id] ? 'is-open' : ''} /> {open[d.id] ? 'Hide' : 'Show'} emails
                    </button>
                  )}
                  {open[d.id] && <DemoHistory demoId={d.id} reloadKey={sent} />}
                </div>
                <div className="adm-demos__act">
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => setReplying(d)}><Mail size={16} /> Email {d.full_name.split(/\s+/)[0]}</button>
                  <select className="field__input" value={d.status} onChange={(e) => update(d, { status: e.target.value })} aria-label="Status">
                    {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
                  </select>
                  <input className="field__input" placeholder="Note (only admins see it)" defaultValue={d.note || ''} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} onBlur={() => notes[d.id] !== undefined && notes[d.id] !== (d.note || '') && update(d, { note: notes[d.id] })} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {replying && (
        <ReplyModal
          demo={replying}
          hasVideo={Boolean(video?.url)}
          onClose={() => setReplying(null)}
          onSent={(updated) => {
            setData(data.map((x) => (x.id === updated.id ? { ...x, status: updated.status, emails: updated.messages.length, lastEmailedAt: updated.messages[0]?.created_at } : x)));
            setOpen({ ...open, [updated.id]: true });
            setSent((n) => n + 1);
            setReplying(null);
          }}
        />
      )}
    </>
  );
}
