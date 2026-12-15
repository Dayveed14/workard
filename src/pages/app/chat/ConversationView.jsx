import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Hash, Lock, Phone, Pin, Users } from 'lucide-react';
import Avatar from '../../../components/Avatar.jsx';
import { api } from '../../../api/client.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useChat } from '../../../context/ChatContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import Message from './Message.jsx';
import Composer from './Composer.jsx';
import ThreadPanel from './ThreadPanel.jsx';
import ChannelInfo from './ChannelInfo.jsx';
import { titleOf, dayLabel, sameDay, minutesBetween } from './chatBits.js';

// One conversation: header, messages (older ones load as you scroll up), the message box,
// and a side panel (a thread, the people in it, or pinned messages).
export default function ConversationView({ id, editMinutes, canUseChannels, onChanged, highlight }) {
  const { user } = useAuth();
  const chat = useChat();
  const toast = useToast();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [panel, setPanel] = useState(null); // { type: 'thread', message } | { type: 'info' } | { type: 'pinned' }
  const [pinned, setPinned] = useState([]);
  const [typing, setTyping] = useState(null);
  const [firstUnread, setFirstUnread] = useState(null);
  const scroller = useRef(null);
  const stick = useRef(true); // keep to the bottom while you're at the bottom
  const keepFrom = useRef(null); // after loading older messages, keep your place
  const typingTimer = useRef(null);
  const me = user?.id;

  const load = useCallback(async () => {
    setError('');
    try {
      const [detail, page] = await Promise.all([api(`/api/chat/conversations/${id}`), api(`/api/chat/conversations/${id}/messages`)]);
      setConversation({ ...detail, me });
      setMessages(page.messages);
      setHasMore(page.hasMore);
      setFirstUnread(page.messages.find((m) => m.id > detail.lastReadId && m.userId !== me)?.id || null);
      stick.current = true;
    } catch (err) {
      setError(err.message);
    }
  }, [id, me]);

  useEffect(() => {
    setConversation(null);
    setMessages([]);
    setPanel(null);
    load();
    chat.setActiveConversation?.(Number(id));
    return () => chat.setActiveConversation?.(null);
  }, [id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // Read up to the newest message on screen
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    if (!lastId || !conversation || document.visibilityState !== 'visible') return;
    api(`/api/chat/conversations/${id}/read`, { method: 'POST', body: { messageId: lastId } })
      .then((totals) => {
        chat.setUnread?.(totals);
        onChanged?.({ id: Number(id), read: true });
      })
      .catch(() => {});
  }, [lastId, conversation?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live: new and changed messages, typing
  useEffect(
    () =>
      chat.subscribe((event, d) => {
        if (event === 'message.new' && d.conversationId === Number(id) && !d.message.parentId) {
          setMessages((now) => (now.some((m) => m.id === d.message.id) ? now : [...now, d.message]));
          if (d.message.userId === typing?.userId) setTyping(null);
        }
        if (event === 'message.updated' && d.message.conversationId === Number(id)) {
          setMessages((now) => now.map((m) => (m.id === d.message.id ? d.message : m)));
          setPinned((now) => (d.message.pinned ? now : now.filter((m) => m.id !== d.message.id)));
        }
        if (event === 'typing' && d.conversationId === Number(id) && !d.parentId) {
          setTyping({ name: d.name, userId: d.userId });
          clearTimeout(typingTimer.current);
          typingTimer.current = setTimeout(() => setTyping(null), 4000);
        }
        if (event === 'conversation.updated' && d.conversationId === Number(id)) load();
      }),
    [chat, id, load, typing?.userId]
  );

  // Scrolling: to the bottom for new messages (if you were there); keep your place for older ones
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (keepFrom.current !== null) {
      el.scrollTop = el.scrollHeight - keepFrom.current;
      keepFrom.current = null;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (highlight) document.getElementById(`msg-${highlight}`)?.scrollIntoView({ block: 'center' });
  }, [highlight, messages.length]);

  const onScroll = async () => {
    const el = scroller.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (el.scrollTop < 60 && hasMore && messages.length) {
      setHasMore(false);
      const page = await api(`/api/chat/conversations/${id}/messages?before=${messages[0].id}`);
      keepFrom.current = el.scrollHeight - el.scrollTop;
      setMessages((now) => [...page.messages, ...now]);
      setHasMore(page.hasMore);
    }
  };

  const names = useMemo(() => new Map((conversation?.members || []).map((m) => [m.userId, m.name])), [conversation]);

  const huddle = async () => {
    try {
      const { meetingId } = await api(`/api/chat/conversations/${id}/huddle`, { method: 'POST' });
      window.open(`/meetings/${meetingId}/room`, '_blank', 'noopener');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openPinned = async () => {
    setPanel({ type: 'pinned' });
    setPinned(await api(`/api/chat/conversations/${id}/pinned`).catch(() => []));
  };

  if (error) {
    return (
      <section className="chat-view chat-view--empty">
        <p>{error}</p>
        <Link to="/chat" className="btn btn--outline">Back to chat</Link>
      </section>
    );
  }
  if (!conversation) return <section className="chat-view"><div className="page-loader"><span className="page-loader__spinner" /></div></section>;

  const isChannel = conversation.kind === 'channel';
  const other = conversation.kind === 'dm' ? conversation.people[0] : null;
  const common = { me, names, people: conversation.members, isChannel, canWrite: conversation.canWrite, editMinutes, onOpenThread: (m) => setPanel({ type: 'thread', message: m }) };

  return (
    <div className="chat-view-wrap">
      <section className="chat-view">
        <header className="chat-view__head">
          <Link to="/chat" className="icon-btn chat-view__back" aria-label="Back to conversations"><ArrowLeft size={18} /></Link>
          <div className="chat-view__title">
            {isChannel ? (
              <h2>{conversation.isPrivate ? <Lock size={16} /> : <Hash size={16} />}{conversation.name}</h2>
            ) : (
              <h2>
                {other && (
                  <span className="chat-msg__avatar">
                    <Avatar name={other.name} src={other.photoUrl} size={28} />
                    {chat.isOnline(other.userId) && <span className="chat-dot" />}
                  </span>
                )}
                {titleOf(conversation)}
              </h2>
            )}
            <span className="chat-view__topic">
              {isChannel ? conversation.topic || `${conversation.memberCount} people` : other ? [other.jobTitle, chat.isOnline(other.userId) ? 'Online' : null].filter(Boolean).join(' · ') : `${conversation.memberCount} people`}
              {conversation.archived && ' · Archived'}
            </span>
          </div>
          <div className="chat-view__tools">
            {canUseChannels && conversation.canWrite && (
              <button type="button" className="icon-btn" title="Start a huddle (video call)" aria-label="Start a huddle" onClick={huddle}><Phone size={18} /></button>
            )}
            <button type="button" className="icon-btn" title="Pinned messages" aria-label="Pinned messages" onClick={openPinned}><Pin size={18} /></button>
            <button type="button" className="icon-btn chat-view__people" title="People" aria-label="People and settings" onClick={() => setPanel({ type: 'info' })}>
              <Users size={18} /> <span>{conversation.memberCount}</span>
            </button>
          </div>
        </header>

        <div className="chat-view__messages" ref={scroller} onScroll={onScroll}>
          {!hasMore && (
            <div className="chat-view__start">
              <strong>{isChannel ? `This is the start of #${conversation.name}` : `This is the start of your conversation with ${titleOf(conversation)}`}</strong>
              <span>Only the people in it can see these messages. Messages are kept for your plan’s chat history, then deleted.</span>
            </div>
          )}
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            const compact = !newDay && prev && prev.userId === m.userId && !prev.deleted && minutesBetween(prev.createdAt, m.createdAt) < 5 && m.id !== firstUnread;
            return (
              <div key={m.id}>
                {newDay && <div className="chat-day"><span>{dayLabel(m.createdAt)}</span></div>}
                {m.id === firstUnread && <div className="chat-new"><span>New</span></div>}
                <Message m={m} {...common} compact={compact} online={chat.isOnline(m.userId)} />
              </div>
            );
          })}
        </div>

        <div className="chat-typing">{typing ? `${typing.name} is typing…` : ''}</div>
        {conversation.canWrite ? (
          <Composer
            conversation={conversation}
            placeholder={isChannel ? `Message #${conversation.name}` : `Message ${titleOf(conversation)}`}
            onSent={(m) => {
              stick.current = true;
              setMessages((now) => (now.some((x) => x.id === m.id) ? now : [...now, m]));
            }}
          />
        ) : (
          <p className="chat-view__readonly">{conversation.archived ? 'This channel is archived. You can still read it.' : 'Channels aren’t switched on for your company. You can still read this one.'}</p>
        )}
      </section>

      {panel?.type === 'thread' && <ThreadPanel conversation={conversation} parent={panel.message} names={names} editMinutes={editMinutes} onClose={() => setPanel(null)} />}
      {panel?.type === 'info' && <ChannelInfo conversation={conversation} onClose={() => setPanel(null)} onChanged={() => { load(); onChanged?.(); }} />}
      {panel?.type === 'pinned' && (
        <aside className="chat-panel" aria-label="Pinned messages">
          <header className="chat-panel__head">
            <strong>Pinned</strong>
            <button type="button" className="icon-btn" onClick={() => setPanel(null)} aria-label="Close">×</button>
          </header>
          <div className="chat-panel__body">
            {pinned.length === 0 && <p className="muted chat-panel__empty">Nothing pinned yet. Pin a message to keep it here for everyone.</p>}
            {pinned.map((m) => <Message key={m.id} m={m} {...common} inThread />)}
          </div>
        </aside>
      )}
    </div>
  );
}
