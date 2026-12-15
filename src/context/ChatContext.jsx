import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, API_URL } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

// ============================================================
// Team chat's live connection, shared by the whole app:
//   - opens the WebSocket (ticket first: GET /api/chat/ticket) and reconnects if it drops
//   - keeps the unread totals for the menu badge and the tab title
//   - who's online
//   - pops a browser notification for DMs and @mentions when Workard isn't on screen
//   - lets the chat screens listen to events: const off = subscribe((event, data) => …)
// No connection (network, old browser): the unread totals are checked every minute instead.
// ============================================================

const ChatContext = createContext(null);

// Where the socket lives. Vercel can't forward WebSockets, so in production it goes
// straight to the API server: VITE_SOCKET_URL (e.g. wss://workard-api.onrender.com),
// else VITE_API_URL, else this same site (local development, through Vite).
function socketBase() {
  const explicit = (import.meta.env.VITE_SOCKET_URL || '').replace(/\/$/, '');
  if (explicit) return explicit;
  if (API_URL) return API_URL.replace(/^http/, 'ws');
  return `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`;
}

export function ChatProvider({ children }) {
  const { subscription, isSupportVisit, user, organization } = useAuth();
  const enabled = Boolean(subscription?.features?.includes('chat')) && !isSupportVisit;
  const [unread, setUnread] = useState({ conversations: 0, mentions: 0 });
  const [online, setOnline] = useState(() => new Set());
  const [connected, setConnected] = useState(false);
  const listeners = useRef(new Set());
  const socketRef = useRef(null);
  const activeConversation = useRef(null); // the one on screen (its messages count as read)

  const refreshUnread = useCallback(() => {
    if (!enabled) return;
    api('/api/chat/unread').then(setUnread).catch(() => {});
  }, [enabled]);

  const emit = (event, data) => {
    for (const fn of listeners.current) fn(event, data);
  };

  // A browser notification, only when Workard isn't the window you're looking at
  const notifyBrowser = useCallback((data) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (document.visibilityState === 'visible' && document.hasFocus()) return;
    const m = data.message;
    const where = data.kind === 'channel' ? ` in #${data.conversationName}` : '';
    const text = (m.body || '').replace(/<@\d+>/g, '@…').replace(/<!channel>/g, '@channel').replace(/<huddle:\d+>/g, 'started a huddle') || (m.files?.length ? `📎 ${m.files[0].name}` : '');
    try {
      const n = new Notification(`${m.name}${where}`, { body: text.slice(0, 140), tag: `chat-${data.conversationId}`, icon: '/favicon.svg' });
      n.onclick = () => {
        window.focus();
        window.location.assign(`/chat/${data.conversationId}`);
      };
    } catch {
      /* some browsers only allow notifications from a service worker */
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    let retry = 0;
    let timer = null;

    const connect = async () => {
      try {
        const { ticket } = await api('/api/chat/ticket');
        if (stopped) return;
        const ws = new WebSocket(`${socketBase()}/api/chat/socket?ticket=${encodeURIComponent(ticket)}`);
        socketRef.current = ws;
        ws.onopen = () => {
          retry = 0;
          setConnected(true);
          refreshUnread();
        };
        ws.onmessage = (e) => {
          let msg;
          try {
            msg = JSON.parse(e.data);
          } catch {
            return;
          }
          const { event, data } = msg;
          if (event === 'hello') setOnline(new Set(data.online));
          if (event === 'presence') {
            setOnline((prev) => {
              const next = new Set(prev);
              if (data.online) next.add(data.userId);
              else next.delete(data.userId);
              return next;
            });
          }
          if (event === 'message.new') {
            const mine = data.message.userId === user?.id;
            const onScreen = activeConversation.current === data.conversationId && document.visibilityState === 'visible';
            if (!mine && !onScreen && !data.message.parentId) refreshUnread();
            if (!mine && data.notify?.includes(user?.id) && !onScreen) notifyBrowser(data);
          }
          if (event === 'conversation.read' || event === 'conversations.changed') refreshUnread();
          emit(event, data);
        };
        ws.onclose = () => {
          setConnected(false);
          socketRef.current = null;
          if (stopped) return;
          // Try again: 2s, 4s, 8s … up to a minute
          retry += 1;
          timer = setTimeout(connect, Math.min(60_000, 1000 * 2 ** retry));
        };
      } catch {
        if (stopped) return;
        retry += 1;
        timer = setTimeout(connect, Math.min(60_000, 1000 * 2 ** retry));
      }
    };
    connect();
    refreshUnread();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socketRef.current?.close();
    };
  }, [enabled, organization?.id, refreshUnread, notifyBrowser, user?.id]);

  // Without a live connection: check the unread totals every minute
  useEffect(() => {
    if (!enabled || connected) return undefined;
    const t = setInterval(refreshUnread, 60_000);
    return () => clearInterval(t);
  }, [enabled, connected, refreshUnread]);

  // "(3) Workard" in the browser tab
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '');
    document.title = unread.conversations > 0 ? `(${unread.conversations}) ${base}` : base;
  }, [unread.conversations]);

  const value = useMemo(
    () => ({
      enabled,
      connected,
      unread,
      setUnread,
      refreshUnread,
      online,
      isOnline: (userId) => online.has(Number(userId)),
      subscribe: (fn) => {
        listeners.current.add(fn);
        return () => listeners.current.delete(fn);
      },
      // "typing…" (sent at most every 2 seconds by the server)
      sendTyping: (conversationId, parentId = null) => {
        const ws = socketRef.current;
        if (ws?.readyState === 1) ws.send(JSON.stringify({ event: 'typing', data: { conversationId, parentId } }));
      },
      setActiveConversation: (id) => {
        activeConversation.current = id;
      },
    }),
    [enabled, connected, unread, refreshUnread, online]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export const useChat = () => useContext(ChatContext) || { enabled: false, unread: { conversations: 0, mentions: 0 }, online: new Set(), isOnline: () => false, subscribe: () => () => {} };
