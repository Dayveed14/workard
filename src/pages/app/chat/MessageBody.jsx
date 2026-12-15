import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, FileText, FolderKanban, Phone } from 'lucide-react';
import LinkedText from '../../../components/LinkedText.jsx';
import { api } from '../../../api/client.js';
import { tokens, workardLinks } from './chatBits.js';

// A Workard link's preview. It's fetched with YOUR access, so you only ever see
// a preview of something you're allowed to open.
const PREVIEW = {
  tasks: { icon: CheckSquare, label: 'Task', url: (id) => `/api/tasks/${id}`, title: (d) => d.title, sub: (d) => d.status?.replace('_', ' ') },
  projects: { icon: FolderKanban, label: 'Project', url: (id) => `/api/projects/${id}`, title: (d) => d.name || d.title, sub: (d) => d.status },
  invoices: { icon: FileText, label: 'Invoice', url: (id) => `/api/invoices/${id}`, title: (d) => d.invoice_number || d.number, sub: (d) => d.customer_name },
};
const cache = new Map();

function LinkPreview({ kind, id }) {
  const [data, setData] = useState(cache.get(`${kind}:${id}`));
  useEffect(() => {
    const key = `${kind}:${id}`;
    if (cache.has(key)) return;
    api(PREVIEW[kind].url(id))
      .then((d) => {
        const item = d.task || d.project || d.invoice || d;
        cache.set(key, item);
        setData(item);
      })
      .catch(() => cache.set(key, null));
  }, [kind, id]);
  if (!data) return null;
  const p = PREVIEW[kind];
  const Icon = p.icon;
  return (
    <Link to={`/${kind}/${id}`} className="chat-preview">
      <Icon size={16} />
      <span>
        <em>{p.label}</em>
        <strong>{p.title(data)}</strong>
        {p.sub(data) && <span>{p.sub(data)}</span>}
      </span>
    </Link>
  );
}

// The text of a message: @mentions as names, links clickable, huddles as a Join button
export default function MessageBody({ body, names, me }) {
  const parts = tokens(body);
  const huddle = parts.find((t) => t.type === 'huddle');
  if (huddle) {
    return (
      <div className="chat-huddle">
        <Phone size={16} />
        <span>Started a huddle</span>
        <Link to={`/meetings/${huddle.meetingId}/room`} className="btn btn--success btn--sm">Join</Link>
      </div>
    );
  }
  return (
    <>
      <div className="chat-msg__text">
        {parts.map((t, i) => {
          if (t.type === 'mention') return <span key={i} className={`chat-mention ${t.userId === me ? 'is-me' : ''}`}>@{names.get(t.userId) || 'someone'}</span>;
          if (t.type === 'channel') return <span key={i} className="chat-mention is-me">@channel</span>;
          return <LinkedText key={i} text={t.text} />;
        })}
      </div>
      {workardLinks(body).map((l) => <LinkPreview key={`${l.kind}${l.id}`} {...l} />)}
    </>
  );
}
