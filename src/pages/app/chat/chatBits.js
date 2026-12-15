// Small helpers shared by the chat screens

// What a conversation is called: "#sales", or the other people's names
export function titleOf(c) {
  if (!c) return '';
  if (c.kind === 'channel') return c.name;
  if (!c.people?.length) return 'Just you';
  return c.people.map((p) => (c.kind === 'group' ? p.name.split(' ')[0] : p.name)).join(', ');
}

const pad = (n) => String(n).padStart(2, '0');
const toDate = (v) => new Date(typeof v === 'string' && !v.includes('T') ? v.replace(' ', 'T') : v);

export function timeOf(v) {
  const d = toDate(v);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// "Today", "Yesterday", "Mon 8 Dec"
export function dayLabel(v) {
  const d = toDate(v);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

export const sameDay = (a, b) => toDate(a).toDateString() === toDate(b).toDateString();
export const minutesBetween = (a, b) => Math.abs(toDate(b) - toDate(a)) / 60000;
export const minutesAgo = (v) => (Date.now() - toDate(v).getTime()) / 60000;

// Splits message text into pieces: plain text, @mentions, @channel, a huddle
//   "<@12> see this <!channel>" → [{mention 12}, {text " see this "}, {channel}]
const TOKEN = /(<@\d+>|<!channel>|<huddle:\d+>)/g;
export function tokens(body) {
  return String(body || '')
    .split(TOKEN)
    .filter(Boolean)
    .map((part) => {
      let m = /^<@(\d+)>$/.exec(part);
      if (m) return { type: 'mention', userId: Number(m[1]) };
      if (part === '<!channel>') return { type: 'channel' };
      m = /^<huddle:(\d+)>$/.exec(part);
      if (m) return { type: 'huddle', meetingId: Number(m[1]) };
      return { type: 'text', text: part };
    });
}

// Links to things in Workard get a small preview card: /tasks/12, /projects/3, /invoices/40
const OWN = /(?:https?:\/\/[^\s/]+)?\/(tasks|projects|invoices)\/(\d+)\b/g;
export function workardLinks(body) {
  const found = [];
  for (const m of String(body || '').matchAll(OWN)) {
    if (!found.some((f) => f.kind === m[1] && f.id === Number(m[2]))) found.push({ kind: m[1], id: Number(m[2]) });
  }
  return found.slice(0, 3);
}

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '👀', '🙏', '✅', '🔥'];

export const fileSize = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Typing "@Bola Ade" in the box becomes <@12> in the saved message (and back again to edit it)
export function toSaved(text, people, isChannel) {
  let out = String(text);
  for (const p of [...people].sort((a, b) => b.name.length - a.name.length)) {
    out = out.split(`@${p.name}`).join(`<@${p.userId}>`);
  }
  if (isChannel) out = out.replace(/(^|\s)@(channel|everyone|here)\b/gi, '$1<!channel>');
  return out;
}

export function toTyped(body, names) {
  return String(body || '')
    .replace(/<@(\d+)>/g, (m, id) => `@${names.get(Number(id)) || 'someone'}`)
    .replace(/<!channel>/g, '@channel');
}
