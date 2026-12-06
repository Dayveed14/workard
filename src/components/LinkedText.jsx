import { ExternalLink } from 'lucide-react';
import './LinkedText.css';

// Text that people type (comments, announcements, task details…) with any web links made
// clickable and SHORT, so a long link can't stretch the page:
//   https://www.google.com/search?q=getpaidhr&oq=…  →  google.com/search…
// The full address still opens (and shows when you hover over it). Nothing is sent to a
// link-shortening service: the link itself is unchanged, only how it's shown.
const URL_PATTERN = /((?:https?:\/\/|www\.)[^\s<>"]+)/gi;
const MAX_LABEL = 40;

// "https://www.google.com/search?q=…" → "google.com/search…"
export function shortLink(url) {
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    const host = u.hostname.replace(/^www\./, '');
    const [first, ...rest] = u.pathname.split('/').filter(Boolean);
    let label = first ? `${host}/${first}` : host;
    const more = rest.length > 0 || u.search || u.hash;
    if (label.length > MAX_LABEL) label = label.slice(0, MAX_LABEL - 1);
    return more || label.length < (first ? `${host}/${first}` : host).length ? `${label}…` : label;
  } catch {
    return url.length > MAX_LABEL ? `${url.slice(0, MAX_LABEL - 1)}…` : url;
  }
}

// Splits off punctuation that ends a sentence, e.g. "see https://x.com/a." → link + "."
function splitTrailing(match) {
  const trail = /[.,;:!?'")\]]+$/.exec(match)?.[0] || '';
  // keep a closing bracket that belongs to the link, e.g. …/wiki/Lagos_(state)
  if (trail.startsWith(')') && match.includes('(')) return [match, ''];
  return [match.slice(0, match.length - trail.length), trail];
}

export default function LinkedText({ text }) {
  if (!text) return null;
  const parts = String(text).split(URL_PATTERN);
  return (
    <span className="linked-text">
      {parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const [url, trail] = splitTrailing(part);
        const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        return (
          <span key={i}>
            <a className="linked-text__link" href={href} target="_blank" rel="noopener noreferrer" title={url}>
              {shortLink(url)}
              <ExternalLink size={12} aria-hidden="true" />
            </a>
            {trail}
          </span>
        );
      })}
    </span>
  );
}
