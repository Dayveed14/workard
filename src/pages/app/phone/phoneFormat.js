// Small helpers shared by the Phone pages

// +2348031234567 → 0803 123 4567 (how people in Nigeria write numbers)
export function showNumber(n) {
  if (!n) return '';
  const m = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(n);
  if (m) return `0${m[1]} ${m[2]} ${m[3]}`;
  const land = /^\+234(\d{2})(\d{4})(\d{4})$/.exec(n);
  return land ? `0${land[1]} ${land[2]} ${land[3]}` : n;
}

// 95 → "1:35"
export function duration(sec) {
  const s = Number(sec) || 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
}

export const CALL_STATUS = {
  dialing: { label: 'Calling…', tone: 'blue' },
  ringing: { label: 'Ringing', tone: 'blue' },
  in_progress: { label: 'On the call', tone: 'blue' },
  completed: { label: 'Answered', tone: 'green' },
  no_answer: { label: 'No answer', tone: 'amber' },
  busy: { label: 'Busy', tone: 'amber' },
  failed: { label: 'Failed', tone: 'red' },
  missed: { label: 'Missed', tone: 'red' },
  voicemail: { label: 'Voicemail', tone: 'amber' },
};

export const RECORDING_MODES = {
  off: 'Don’t record calls',
  all: 'Record all calls',
  inbound: 'Record incoming calls only',
  outbound: 'Record outgoing calls only',
  selected: 'Record only the staff I choose',
};

// The other side of the call (the customer, or their number)
export const otherParty = (c) => c.customer_name || showNumber(c.direction === 'outbound' ? c.to_number : c.from_number);
