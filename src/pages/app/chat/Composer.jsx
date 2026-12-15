import { useRef, useState } from 'react';
import { Paperclip, Send, X } from 'lucide-react';
import Avatar from '../../../components/Avatar.jsx';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { useChat } from '../../../context/ChatContext.jsx';
import { toSaved, fileSize } from './chatBits.js';

const MAX_FILES = 5;
const MAX_MB = 20;

// The message box. Enter sends, Shift+Enter is a new line. Type @ to mention someone
// in the conversation (@channel tells everyone in a channel). Up to 5 files, 20 MB each.
export default function Composer({ conversation, parentId = null, placeholder, onSent }) {
  const toast = useToast();
  const chat = useChat();
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [mention, setMention] = useState(null); // { query, start }
  const [pick, setPick] = useState(0);
  const box = useRef(null);
  const fileInput = useRef(null);

  const isChannel = conversation.kind === 'channel';
  const people = conversation.members.filter((m) => m.userId !== conversation.me);
  const matches = mention
    ? [
        ...(isChannel && 'channel'.startsWith(mention.query.toLowerCase()) ? [{ userId: 'channel', name: 'channel', jobTitle: 'Tell everyone in this channel' }] : []),
        ...people.filter((p) => p.name.toLowerCase().includes(mention.query.toLowerCase())),
      ].slice(0, 6)
    : [];

  const onChange = (e) => {
    const value = e.target.value;
    setText(value);
    // "@bo" just before the cursor → suggest people
    const before = value.slice(0, e.target.selectionStart);
    const m = /(^|\s)@([\w.'-]*)$/.exec(before);
    setMention(m ? { query: m[2], start: before.length - m[2].length - 1 } : null);
    setPick(0);
    chat.sendTyping(conversation.id, parentId);
  };

  const choose = (p) => {
    const end = mention.start + 1 + mention.query.length;
    const next = `${text.slice(0, mention.start)}@${p.name} ${text.slice(end)}`;
    setText(next);
    setMention(null);
    requestAnimationFrame(() => {
      box.current?.focus();
      const pos = mention.start + p.name.length + 2;
      box.current?.setSelectionRange(pos, pos);
    });
  };

  const addFiles = (list) => {
    const chosen = [...list].filter((f) => {
      if (f.size > MAX_MB * 1024 * 1024) {
        toast.error(`${f.name} is over ${MAX_MB} MB`);
        return false;
      }
      return true;
    });
    setFiles((now) => [...now, ...chosen].slice(0, MAX_FILES));
  };

  const send = async () => {
    const body = toSaved(text.trim(), people, isChannel);
    if ((!body && !files.length) || busy) return;
    setBusy(true);
    try {
      let message;
      if (files.length) {
        const form = new FormData();
        form.append('body', body);
        if (parentId) form.append('parentId', String(parentId));
        for (const f of files) form.append('files', f);
        message = await api(`/api/chat/conversations/${conversation.id}/messages`, { method: 'POST', formData: form });
      } else {
        message = await api(`/api/chat/conversations/${conversation.id}/messages`, { method: 'POST', body: { body, parentId } });
      }
      setText('');
      setFiles([]);
      onSent?.(message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
      box.current?.focus();
    }
  };

  const onKeyDown = (e) => {
    if (matches.length) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setPick((p) => (p + 1) % matches.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setPick((p) => (p - 1 + matches.length) % matches.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        choose(matches[pick]);
        return;
      }
      if (e.key === 'Escape') {
        setMention(null);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div
      className="chat-composer"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        addFiles(e.dataTransfer.files);
      }}
    >
      {matches.length > 0 && (
        <ul className="chat-mentions" role="listbox">
          {matches.map((p, i) => (
            <li key={p.userId}>
              <button type="button" className={i === pick ? 'is-active' : ''} onMouseDown={(e) => { e.preventDefault(); choose(p); }}>
                {p.userId === 'channel' ? <span className="chat-mentions__all">@</span> : <Avatar name={p.name} src={p.photoUrl} size={24} />}
                <strong>{p.name}</strong>
                {p.jobTitle && <span>{p.jobTitle}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <div className="chat-composer__files">
          {files.map((f, i) => (
            <span key={`${f.name}${i}`} className="chat-composer__file">
              <Paperclip size={14} /> {f.name} <em>{fileSize(f.size)}</em>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((now) => now.filter((_, j) => j !== i))}><X size={14} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="chat-composer__row">
        <button type="button" className="icon-btn" aria-label="Attach files" title="Attach files" onClick={() => fileInput.current?.click()}>
          <Paperclip size={18} />
        </button>
        <input ref={fileInput} type="file" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
        <textarea
          ref={box}
          rows={1}
          className="chat-composer__input"
          placeholder={placeholder}
          value={text}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={(e) => e.clipboardData.files.length && addFiles(e.clipboardData.files)}
          aria-label="Message"
        />
        <button type="button" className="btn btn--primary chat-composer__send" disabled={busy || (!text.trim() && !files.length)} onClick={send} aria-label="Send">
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
