import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, BellOff, Bell, LogOut, UserMinus, UserPlus, X, ShieldCheck } from 'lucide-react';
import Avatar from '../../../components/Avatar.jsx';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { useChat } from '../../../context/ChatContext.jsx';
import { PeoplePicker } from './ChatModals.jsx';

// Who's in the conversation, and (channels) its topic, adding people, leaving, archiving
export default function ChannelInfo({ conversation, onClose, onChanged }) {
  const toast = useToast();
  const chat = useChat();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [chosen, setChosen] = useState([]);
  const [topic, setTopic] = useState(conversation.topic || '');
  const isChannel = conversation.kind === 'channel';
  const canAdd = isChannel && !conversation.isAuto && conversation.canWrite && (!conversation.isPrivate || conversation.isAdmin);

  const run = async (fn, done) => {
    try {
      await fn();
      if (done) toast.success(done);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const path = `/api/chat/conversations/${conversation.id}`;

  return (
    <aside className="chat-panel" aria-label="People and settings">
      <header className="chat-panel__head">
        <strong>{isChannel ? `#${conversation.name}` : 'People'}</strong>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </header>
      <div className="chat-panel__body chat-info">
        {isChannel && (
          <div className="chat-info__section">
            <label className="field__label" htmlFor="topic">Topic</label>
            <input
              id="topic"
              className="field__input"
              value={topic}
              maxLength={250}
              disabled={!conversation.canWrite}
              onChange={(e) => setTopic(e.target.value)}
              onBlur={() => topic !== (conversation.topic || '') && run(() => api(path, { method: 'PATCH', body: { topic } }), 'Topic saved')}
              placeholder="What this channel is for"
            />
            {conversation.isAuto && <p className="muted chat-info__note">Everyone in this {conversation.name === 'general' ? 'company' : 'department or team'} is in here automatically.</p>}
          </div>
        )}

        <div className="chat-info__section">
          <div className="chat-info__title">
            <strong>{conversation.memberCount} people</strong>
            {canAdd && <button type="button" className="btn btn--outline btn--sm" onClick={() => setAdding((a) => !a)}><UserPlus size={14} /> Add</button>}
          </div>
          {adding && (
            <div className="chat-info__add">
              <PeoplePicker chosen={chosen} onChange={setChosen} exclude={conversation.members.map((m) => m.userId)} />
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={!chosen.length}
                onClick={() => run(() => api(`${path}/people`, { method: 'POST', body: { userIds: chosen.map((p) => p.userId) } }), 'Added').then(() => { setAdding(false); setChosen([]); })}
              >
                Add {chosen.length || ''}
              </button>
            </div>
          )}
          <ul className="chat-info__people">
            {conversation.members.map((m) => (
              <li key={m.userId}>
                <span className="chat-msg__avatar">
                  <Avatar name={m.name} src={m.photoUrl} size={28} />
                  {chat.isOnline(m.userId) && <span className="chat-dot" />}
                </span>
                <span className="chat-info__who">
                  <strong>{m.name}{m.userId === conversation.me ? ' (you)' : ''}</strong>
                  <span>{[m.jobTitle, m.isAdmin && isChannel ? 'Channel admin' : null, m.left ? 'Left the company' : null].filter(Boolean).join(' · ')}</span>
                </span>
                {isChannel && conversation.isAdmin && !conversation.isAuto && m.userId !== conversation.me && (
                  <>
                    {!m.isAdmin && (
                      <button type="button" className="icon-btn" title="Make channel admin" aria-label="Make channel admin" onClick={() => run(() => api(`${path}/admins/${m.userId}`, { method: 'PUT', body: { isAdmin: true } }), `${m.name} is now an admin`)}>
                        <ShieldCheck size={16} />
                      </button>
                    )}
                    <button type="button" className="icon-btn" title="Remove from channel" aria-label="Remove from channel" onClick={() => window.confirm(`Remove ${m.name} from #${conversation.name}?`) && run(() => api(`${path}/people/${m.userId}`, { method: 'DELETE' }), 'Removed')}>
                      <UserMinus size={16} />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="chat-info__section chat-info__actions">
          <button type="button" className="btn btn--outline btn--sm" onClick={() => run(() => api(`${path}/mute`, { method: 'PUT', body: { muted: !conversation.muted } }), conversation.muted ? 'Notifications back on' : 'Muted: no badge, emails or pop-ups')}>
            {conversation.muted ? <Bell size={14} /> : <BellOff size={14} />} {conversation.muted ? 'Unmute' : 'Mute'}
          </button>
          {isChannel && !conversation.isAuto && (
            <button type="button" className="btn btn--outline btn--sm" onClick={() => window.confirm(`Leave #${conversation.name}?`) && run(() => api(`${path}/leave`, { method: 'POST' })).then(() => navigate('/chat'))}>
              <LogOut size={14} /> Leave
            </button>
          )}
          {isChannel && conversation.isAdmin && !conversation.isAuto && conversation.canWrite && (
            <button type="button" className="btn btn--outline btn--sm" onClick={() => window.confirm(`Archive #${conversation.name}? Nobody can post in it any more; it stays readable.`) && run(() => api(`${path}/archive`, { method: 'POST' }), 'Channel archived').then(() => navigate('/chat'))}>
              <Archive size={14} /> Archive
            </button>
          )}
        </div>
        <p className="muted chat-info__note">Private: only the people listed here can read this conversation. Not owners, HR or Workard.</p>
      </div>
    </aside>
  );
}
