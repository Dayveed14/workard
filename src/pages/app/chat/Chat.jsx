import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Bell, Hash, Lock, MessageSquarePlus, Plus, Search, Users, X, MessagesSquare } from 'lucide-react';
import Avatar from '../../../components/Avatar.jsx';
import { api } from '../../../api/client.js';
import { useChat } from '../../../context/ChatContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import ConversationView from './ConversationView.jsx';
import { NewMessageModal, NewChannelModal, BrowseChannelsModal } from './ChatModals.jsx';
import { titleOf, timeOf, tokens } from './chatBits.js';
import './Chat.css';

// ============================================================
// TEAM CHAT   /chat and /chat/:id
//   Left: your channels and direct messages (unread in bold, @mentions with a count)
//   Right: the open conversation
//   Phones: one at a time (the list, or the conversation with a back arrow)
// ============================================================

function Row({ c, active, online }) {
  const isChannel = c.kind === 'channel';
  const other = c.kind === 'dm' ? c.people[0] : null;
  return (
    <Link to={`/chat/${c.id}`} className={`chat-row ${active ? 'is-active' : ''} ${c.unread && !c.muted ? 'is-unread' : ''} ${c.muted ? 'is-muted' : ''}`}>
      <span className="chat-row__icon">
        {isChannel ? (
          c.isPrivate ? <Lock size={15} /> : <Hash size={15} />
        ) : other ? (
          <span className="chat-msg__avatar">
            <Avatar name={other.name} src={other.photoUrl} size={22} />
            {online(other.userId) && <span className="chat-dot" />}
          </span>
        ) : (
          <Users size={15} />
        )}
      </span>
      <span className="chat-row__name">{titleOf(c)}</span>
      {c.mentions > 0 && !c.muted ? <span className="chat-row__count">{c.mentions}</span> : c.unread > 0 && !c.muted ? <span className="chat-row__dot" /> : null}
    </Link>
  );
}

// Search messages in your own conversations (Business & Enterprise)
function SearchResults({ q, onClose, conversations }) {
  const [results, setResults] = useState(null);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      api(`/api/chat/search?q=${encodeURIComponent(q)}`).then((r) => live && setResults(r)).catch(() => live && setResults([]));
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);
  const nameOf = (id) => {
    const c = conversations.find((x) => x.id === id);
    return c ? (c.kind === 'channel' ? `#${c.name}` : titleOf(c)) : '';
  };
  return (
    <div className="chat-results">
      <div className="chat-results__head">
        <strong>Results for “{q}”</strong>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search"><X size={16} /></button>
      </div>
      {!results && <div className="page-loader"><span className="page-loader__spinner" /></div>}
      {results?.length === 0 && <p className="muted">Nothing found in your conversations.</p>}
      <ul>
        {results?.map((m) => (
          <li key={m.id}>
            <Link to={`/chat/${m.conversationId}?m=${m.id}`} onClick={onClose}>
              <span className="chat-results__meta">{m.name} · {nameOf(m.conversationId)} · {timeOf(m.createdAt)}</span>
              <span className="chat-results__text">
                {tokens(m.body).map((t, i) => (t.type === 'text' ? t.text : t.type === 'mention' ? '@…' : t.type === 'channel' ? '@channel' : ''))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Chat() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const chat = useChat();
  const { role, user } = useAuth();
  const me = user?.id;
  const [data, setData] = useState(null);
  const [modal, setModal] = useState(null);
  const [filter, setFilter] = useState('');
  const [searching, setSearching] = useState('');
  const [askNotify, setAskNotify] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'default');

  const load = useCallback(() => api('/api/chat/conversations').then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);

  // Keep the list fresh: new messages move a conversation to the top and mark it unread
  useEffect(
    () =>
      chat.subscribe((event, d) => {
        if (event === 'message.new' && !d.message.parentId) {
          setData((now) => {
            if (!now) return now;
            const known = now.conversations.find((c) => c.id === d.conversationId);
            if (!known) {
              load(); // a conversation that's new to me
              return now;
            }
            const mine = d.message.userId === me;
            const onScreen = Number(id) === d.conversationId;
            const updated = {
              ...known,
              lastMessageAt: d.message.createdAt,
              unread: mine || onScreen ? known.unread : known.unread + 1,
              mentions: !mine && !onScreen && d.notify?.includes(me) ? known.mentions + 1 : known.mentions,
            };
            return { ...now, conversations: [updated, ...now.conversations.filter((c) => c.id !== d.conversationId)] };
          });
        }
        if (event === 'conversations.changed' || event === 'conversation.updated') load();
        if (event === 'conversation.read') {
          setData((now) => now && { ...now, conversations: now.conversations.map((c) => (c.id === d.conversationId ? { ...c, unread: 0, mentions: 0 } : c)) });
        }
      }),
    [chat, id, load, me]
  );

  // The one on screen counts as read
  const markedRead = useCallback(({ id: convId, read } = {}) => {
    if (read) setData((now) => now && { ...now, conversations: now.conversations.map((c) => (c.id === convId ? { ...c, unread: 0, mentions: 0 } : c)) });
    else load();
  }, [load]);

  const conversations = data?.conversations || [];
  const term = filter.trim().toLowerCase();
  const shown = conversations.filter((c) => !term || titleOf(c).toLowerCase().includes(term));
  const channels = shown.filter((c) => c.kind === 'channel');
  const dms = shown.filter((c) => c.kind !== 'channel');

  const enableNotifications = async () => {
    await Notification.requestPermission();
    setAskNotify(false);
  };

  return (
    <div className={`chat ${id ? 'chat--open' : ''}`}>
      <aside className="chat-list" aria-label="Conversations">
        <div className="chat-list__head">
          <h1>Chat</h1>
          <button type="button" className="icon-btn" title="New message" aria-label="New message" onClick={() => setModal('dm')}><MessageSquarePlus size={18} /></button>
        </div>
        <form
          className="chat-search chat-list__search"
          onSubmit={(e) => {
            e.preventDefault();
            if (data?.canUseChannels && filter.trim().length >= 2) setSearching(filter.trim());
          }}
        >
          <Search size={16} />
          <input className="field__input" placeholder={data?.canUseChannels ? 'Find or search messages (Enter)' : 'Find a conversation'} value={filter} onChange={(e) => setFilter(e.target.value)} />
        </form>

        {askNotify && (
          <button type="button" className="chat-list__notify" onClick={enableNotifications}>
            <Bell size={14} /> Turn on notifications for new messages
          </button>
        )}

        {searching ? (
          <SearchResults q={searching} conversations={conversations} onClose={() => setSearching('')} />
        ) : (
          <nav className="chat-list__groups">
            {data?.canUseChannels && (
              <section>
                <div className="chat-list__label">
                  <span>Channels</span>
                  <button type="button" className="icon-btn" title="New channel" aria-label="New channel" onClick={() => setModal('channel')}><Plus size={16} /></button>
                </div>
                {channels.map((c) => <Row key={c.id} c={c} active={Number(id) === c.id} online={chat.isOnline} />)}
                <button type="button" className="chat-row chat-row--action" onClick={() => setModal('browse')}><Hash size={15} /> Browse channels</button>
              </section>
            )}
            {!data?.canUseChannels && channels.length > 0 && (
              <section>
                <div className="chat-list__label"><span>Channels (read only)</span></div>
                {channels.map((c) => <Row key={c.id} c={c} active={Number(id) === c.id} online={chat.isOnline} />)}
              </section>
            )}
            <section>
              <div className="chat-list__label">
                <span>Direct messages</span>
                <button type="button" className="icon-btn" title="New message" aria-label="New message" onClick={() => setModal('dm')}><Plus size={16} /></button>
              </div>
              {dms.map((c) => <Row key={c.id} c={c} active={Number(id) === c.id} online={chat.isOnline} />)}
              {data && !dms.length && <p className="chat-list__empty">No messages yet. Start one with the + button.</p>}
            </section>
            {data && !data.canUseChannels && role?.isOwner && (
              <p className="chat-list__upsell">Channels, search and huddles come with the Business plan. <Link to="/billing">See plans</Link></p>
            )}
          </nav>
        )}
      </aside>

      <main className="chat-main">
        {id ? (
          <ConversationView key={id} id={id} editMinutes={data?.editMinutes || 15} canUseChannels={Boolean(data?.canUseChannels)} onChanged={markedRead} highlight={params.get('m')} />
        ) : (
          <div className="chat-view chat-view--empty">
            <MessagesSquare size={40} />
            <h2>Team chat</h2>
            <p>Message anyone in your company{data?.canUseChannels ? ', or talk in your department and team channels' : ''}. Only the people in a conversation can read it.</p>
            <div className="chat-view__start-buttons">
              <button type="button" className="btn btn--primary" onClick={() => setModal('dm')}><MessageSquarePlus size={16} /> New message</button>
              {data?.canUseChannels && <button type="button" className="btn btn--outline" onClick={() => setModal('browse')}><Hash size={16} /> Browse channels</button>}
            </div>
          </div>
        )}
      </main>

      {modal === 'dm' && <NewMessageModal onClose={() => setModal(null)} />}
      {modal === 'channel' && <NewChannelModal onClose={() => setModal(null)} />}
      {modal === 'browse' && <BrowseChannelsModal onClose={() => { setModal(null); load(); }} />}
    </div>
  );
}
