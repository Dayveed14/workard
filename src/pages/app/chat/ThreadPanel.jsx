import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useChat } from '../../../context/ChatContext.jsx';
import Message from './Message.jsx';
import Composer from './Composer.jsx';

// A thread: the first message and its replies, beside the conversation
export default function ThreadPanel({ conversation, parent, names, onClose, editMinutes }) {
  const chat = useChat();
  const [data, setData] = useState(null);
  const [typing, setTyping] = useState(null);
  const end = useRef(null);

  useEffect(() => {
    let live = true;
    api(`/api/chat/conversations/${conversation.id}/messages?parentId=${parent.id}`).then((d) => live && setData(d)).catch(() => {});
    return () => {
      live = false;
    };
  }, [conversation.id, parent.id]);

  useEffect(
    () =>
      chat.subscribe((event, d) => {
        if (event === 'message.new' && d.message.parentId === parent.id) {
          setData((now) => (now && !now.messages.some((m) => m.id === d.message.id) ? { ...now, messages: [...now.messages, d.message] } : now));
        }
        if (event === 'message.updated') {
          setData((now) =>
            now && {
              ...now,
              parent: now.parent.id === d.message.id ? d.message : now.parent,
              messages: now.messages.map((m) => (m.id === d.message.id ? d.message : m)),
            }
          );
        }
        if (event === 'typing' && d.conversationId === conversation.id && d.parentId === parent.id) {
          setTyping(d.name);
          setTimeout(() => setTyping(null), 4000);
        }
      }),
    [chat, conversation.id, parent.id]
  );

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [data?.messages.length]);

  const common = { me: conversation.me, names, people: conversation.members, isChannel: conversation.kind === 'channel', canWrite: conversation.canWrite, editMinutes, inThread: true };

  return (
    <aside className="chat-panel" aria-label="Thread">
      <header className="chat-panel__head">
        <strong>Thread</strong>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close thread"><X size={18} /></button>
      </header>
      <div className="chat-panel__body">
        {data && (
          <>
            <Message m={data.parent} {...common} />
            <div className="chat-panel__count">{data.messages.length} {data.messages.length === 1 ? 'reply' : 'replies'}</div>
            {data.messages.map((m, i) => (
              <Message key={m.id} m={m} {...common} compact={i > 0 && data.messages[i - 1].userId === m.userId} online={chat.isOnline(m.userId)} />
            ))}
          </>
        )}
        <div ref={end} />
      </div>
      {typing && <div className="chat-typing">{typing} is typing…</div>}
      {conversation.canWrite && <Composer conversation={conversation} parentId={parent.id} placeholder="Reply…" />}
    </aside>
  );
}
