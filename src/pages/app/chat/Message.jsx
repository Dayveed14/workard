import { useState } from 'react';
import { MessageSquare, Pencil, Pin, PinOff, SmilePlus, Trash2, Paperclip } from 'lucide-react';
import Avatar from '../../../components/Avatar.jsx';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import MessageBody from './MessageBody.jsx';
import { QUICK_REACTIONS, timeOf, minutesAgo, fileSize, toSaved, toTyped } from './chatBits.js';

// One message. `compact`: same person a moment ago, so no name / picture again.
// Hover (or tap on a phone) shows: react, reply in a thread, pin, and (yours, within
// 15 minutes) edit and delete.
export default function Message({ m, me, names, people, isChannel, compact, canWrite, editMinutes, onOpenThread, inThread, online }) {
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const mine = m.userId === me;
  const recent = minutesAgo(m.createdAt) < editMinutes;

  const call = async (path, method, body) => {
    try {
      await api(`/api/chat/messages/${m.id}${path}`, { method, body });
    } catch (err) {
      toast.error(err.message);
    }
  };
  const react = (emoji, on) => {
    setPicking(false);
    call('/reactions', 'PUT', { emoji, on });
  };
  const saveEdit = async () => {
    await call('', 'PATCH', { body: toSaved(text, people, isChannel) });
    setEditing(false);
  };
  const remove = () => {
    if (window.confirm('Delete this message for everyone?')) call('', 'DELETE');
  };

  if (m.deleted) {
    return (
      <div className={`chat-msg ${compact ? 'chat-msg--compact' : ''}`}>
        <div className="chat-msg__gutter">{!compact && <Avatar name={m.name} src={m.photoUrl} size={36} />}</div>
        <div className="chat-msg__main">
          {!compact && <div className="chat-msg__head"><strong>{m.name}</strong><time>{timeOf(m.createdAt)}</time></div>}
          <p className="chat-msg__deleted">This message was deleted.</p>
        </div>
      </div>
    );
  }

  const images = m.files.filter((f) => f.type?.startsWith('image/'));
  const others = m.files.filter((f) => !f.type?.startsWith('image/'));

  return (
    <div className={`chat-msg ${compact ? 'chat-msg--compact' : ''} ${m.pinned ? 'chat-msg--pinned' : ''}`} id={`msg-${m.id}`}>
      <div className="chat-msg__gutter">
        {compact ? (
          <time className="chat-msg__side-time">{timeOf(m.createdAt)}</time>
        ) : (
          <span className="chat-msg__avatar">
            <Avatar name={m.name} src={m.photoUrl} size={36} />
            {online && <span className="chat-dot" aria-label="Online" />}
          </span>
        )}
      </div>
      <div className="chat-msg__main">
        {!compact && (
          <div className="chat-msg__head">
            <strong>{m.name}</strong>
            <time>{timeOf(m.createdAt)}</time>
            {m.pinned && <span className="chat-msg__pin"><Pin size={12} /> Pinned</span>}
          </div>
        )}
        {editing ? (
          <div className="chat-edit">
            <textarea
              className="field__input"
              value={text}
              autoFocus
              rows={2}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  saveEdit();
                }
                if (e.key === 'Escape') setEditing(false);
              }}
            />
            <div className="chat-edit__buttons">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(false)}>Cancel</button>
              <button type="button" className="btn btn--primary btn--sm" onClick={saveEdit}>Save</button>
            </div>
          </div>
        ) : (
          m.body && <MessageBody body={m.body} names={names} me={me} />
        )}
        {m.editedAt && !editing && <span className="chat-msg__edited">(edited)</span>}

        {images.length > 0 && (
          <div className="chat-images">
            {images.map((f) => (
              <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer"><img src={f.url} alt={f.name} loading="lazy" /></a>
            ))}
          </div>
        )}
        {others.map((f) => (
          <a key={f.url} className="chat-file" href={f.url} target="_blank" rel="noopener noreferrer" download={f.name}>
            <Paperclip size={16} />
            <span><strong>{f.name}</strong><em>{fileSize(f.size)}</em></span>
          </a>
        ))}

        {m.reactions.length > 0 && (
          <div className="chat-reactions">
            {m.reactions.map((r) => (
              <button key={r.emoji} type="button" className={`chat-reaction ${r.mine ? 'is-mine' : ''}`} title={r.names.join(', ')} disabled={!canWrite} onClick={() => react(r.emoji, !r.mine)}>
                {r.emoji} <span>{r.count}</span>
              </button>
            ))}
          </div>
        )}

        {!inThread && m.replyCount > 0 && (
          <button type="button" className="chat-thread-link" onClick={() => onOpenThread(m)}>
            <MessageSquare size={14} /> {m.replyCount} {m.replyCount === 1 ? 'reply' : 'replies'}
            {m.lastReplyAt && <span>· last at {timeOf(m.lastReplyAt)}</span>}
          </button>
        )}
      </div>

      {canWrite && !editing && (
        <div className="chat-msg__actions">
          <button type="button" className="icon-btn" title="React" aria-label="React" onClick={() => setPicking((p) => !p)}><SmilePlus size={16} /></button>
          {!inThread && <button type="button" className="icon-btn" title="Reply in thread" aria-label="Reply in thread" onClick={() => onOpenThread(m)}><MessageSquare size={16} /></button>}
          <button type="button" className="icon-btn" title={m.pinned ? 'Unpin' : 'Pin'} aria-label={m.pinned ? 'Unpin' : 'Pin'} onClick={() => call('/pin', 'PUT', { on: !m.pinned })}>
            {m.pinned ? <PinOff size={16} /> : <Pin size={16} />}
          </button>
          {mine && recent && (
            <>
              <button type="button" className="icon-btn" title="Edit" aria-label="Edit" onClick={() => { setText(toTyped(m.body, names)); setEditing(true); }}><Pencil size={16} /></button>
              <button type="button" className="icon-btn" title="Delete" aria-label="Delete" onClick={remove}><Trash2 size={16} /></button>
            </>
          )}
          {picking && (
            <div className="chat-picker">
              {QUICK_REACTIONS.map((e) => (
                <button key={e} type="button" onClick={() => react(e, true)}>{e}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
