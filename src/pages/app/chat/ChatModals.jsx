import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Hash, Lock, Search, X } from 'lucide-react';
import Modal from '../../../components/Modal.jsx';
import Field from '../../../components/Field.jsx';
import Avatar from '../../../components/Avatar.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { useChat } from '../../../context/ChatContext.jsx';

// Pick people from the company (search by name, department or job)
export function PeoplePicker({ chosen, onChange, exclude = [], max = 500 }) {
  const { data } = useApi('/api/chat/people');
  const chat = useChat();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data || [])
      .filter((p) => !exclude.includes(p.userId) && !chosen.some((c) => c.userId === p.userId))
      .filter((p) => !term || [p.name, p.department, p.jobTitle].some((v) => v?.toLowerCase().includes(term)))
      .slice(0, 30);
  }, [data, q, chosen, exclude]);

  return (
    <div className="chat-pick">
      {chosen.length > 0 && (
        <div className="chat-pick__chosen">
          {chosen.map((p) => (
            <span key={p.userId} className="chat-pick__chip">
              {p.name}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => onChange(chosen.filter((c) => c.userId !== p.userId))}><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
      <label className="chat-search">
        <Search size={16} />
        <input className="field__input" placeholder="Find people" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </label>
      <ul className="chat-pick__list">
        {list.map((p) => (
          <li key={p.userId}>
            <button type="button" disabled={chosen.length >= max} onClick={() => onChange([...chosen, p])}>
              <span className="chat-msg__avatar">
                <Avatar name={p.name} src={p.photoUrl} size={30} />
                {chat.isOnline(p.userId) && <span className="chat-dot" />}
              </span>
              <span>
                <strong>{p.name}</strong>
                <span>{[p.jobTitle, p.department].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          </li>
        ))}
        {data && !list.length && <li className="muted chat-pick__none">Nobody found</li>}
      </ul>
    </div>
  );
}

// New direct message: one person, or a small group (up to 8)
export function NewMessageModal({ onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [chosen, setChosen] = useState([]);
  const start = async () => {
    try {
      const c = await api('/api/chat/dm', { method: 'POST', body: { userIds: chosen.map((p) => p.userId) } });
      onClose();
      navigate(`/chat/${c.id}`);
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <Modal
      title="New message"
      size="sm"
      onClose={onClose}
      footer={<button type="button" className="btn btn--primary" disabled={!chosen.length} onClick={start}>{chosen.length > 1 ? `Message ${chosen.length} people` : 'Message'}</button>}
    >
      <p className="muted">Choose one person, or up to 8 for a group message. Make a channel for bigger groups.</p>
      <PeoplePicker chosen={chosen} onChange={setChosen} max={8} />
    </Modal>
  );
}

export function NewChannelModal({ onClose }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', topic: '', isPrivate: false });
  const [chosen, setChosen] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    setFormError('');
    try {
      const c = await api('/api/chat/channels', { method: 'POST', body: { ...form, userIds: chosen.map((p) => p.userId) } });
      onClose();
      navigate(`/chat/${c.id}`);
    } catch (err) {
      setErrors(err.errors || {});
      setFormError(err.message);
      setBusy(false);
    }
  };
  return (
    <Modal
      title="New channel"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn--primary" disabled={busy || form.name.trim().length < 2} onClick={create}>Create channel</button>
        </>
      }
    >
      <div className="form form--flush">
        {formError && <div className="form__alert"><AlertCircle size={18} /> {formError}</div>}
        <Field label="Name" name="name" error={errors.name} hint="Lower case, no spaces, e.g. q4-launch">
          <input id="name" className="field__input" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. q4-launch" />
        </Field>
        <Field label="Topic" name="topic" optional>
          <input id="topic" className="field__input" maxLength={250} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="What it’s for" />
        </Field>
        <div className="chat-kind">
          <button type="button" className={!form.isPrivate ? 'is-active' : ''} onClick={() => setForm({ ...form, isPrivate: false })}>
            <Hash size={18} /><strong>Public</strong><span>Anyone in the company can find and join it</span>
          </button>
          <button type="button" className={form.isPrivate ? 'is-active' : ''} onClick={() => setForm({ ...form, isPrivate: true })}>
            <Lock size={18} /><strong>Private</strong><span>Only people who are added can see it</span>
          </button>
        </div>
        <p className="field__label">Add people (optional)</p>
        <PeoplePicker chosen={chosen} onChange={setChosen} />
      </div>
    </Modal>
  );
}

export function BrowseChannelsModal({ onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { data } = useApi('/api/chat/channels');
  const [q, setQ] = useState('');
  const list = (data || []).filter((c) => !q.trim() || `${c.name} ${c.topic || ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  const open = async (c) => {
    try {
      if (!c.joined) await api(`/api/chat/conversations/${c.id}/join`, { method: 'POST' });
      onClose();
      navigate(`/chat/${c.id}`);
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <Modal title="Channels" size="sm" onClose={onClose}>
      <label className="chat-search">
        <Search size={16} />
        <input className="field__input" placeholder="Find a channel" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </label>
      <ul className="chat-browse">
        {list.map((c) => (
          <li key={c.id}>
            <span>
              <strong><Hash size={14} />{c.name}</strong>
              <span>{[c.topic, `${c.memberCount} people`].filter(Boolean).join(' · ')}</span>
            </span>
            <button type="button" className={`btn btn--sm ${c.joined ? 'btn--ghost' : 'btn--outline'}`} onClick={() => open(c)}>{c.joined ? 'Open' : 'Join'}</button>
          </li>
        ))}
        {data && !list.length && <li className="muted">No public channels found. Private channels only show to the people in them.</li>}
      </ul>
    </Modal>
  );
}
