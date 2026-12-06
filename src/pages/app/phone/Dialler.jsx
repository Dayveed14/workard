import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Phone, PhoneOff, Smartphone, Monitor } from 'lucide-react';
import Badge from '../../../components/Badge.jsx';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { CALL_STATUS, duration, otherParty, showNumber } from './phoneFormat.js';
import './Dialler.css';

// Make a call. /phone?to=0803…&customerId=5 opens it ready to dial (from a customer's page).
// While a call is on, its status is checked every 2 seconds until it has ended.
export default function Dialler({ phone, onEnded }) {
  const toast = useToast();
  const [params] = useSearchParams();
  const [to, setTo] = useState(params.get('to') || '');
  const customerId = params.get('customerId') || undefined;
  const [call, setCall] = useState(null); // the call in progress
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const timer = useRef(null);
  const line = phone.myLine;
  const usable = phone.usable && !phone.lowCredit && line.canCallOut;

  // Follow the call until it ends
  useEffect(() => {
    if (!call || call.settled_at) return undefined;
    timer.current = setInterval(async () => {
      setNow(Date.now());
      try {
        const latest = await api(`/api/phone/calls/${call.id}`);
        setCall(latest);
        if (latest.settled_at) onEnded?.();
      } catch {
        /* keep trying */
      }
    }, 2000);
    return () => clearInterval(timer.current);
  }, [call, onEnded]);

  const dial = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api('/api/phone/calls', { method: 'POST', body: { to, customerId } });
      setCall(r.call);
      setNow(Date.now());
      if (line.callMode === 'phone') toast.success(`Your phone (${showNumber(line.mobile)}) will ring first. Answer it to be connected.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const hangup = async () => {
    try {
      await api(`/api/phone/calls/${call.id}/hangup`, { method: 'POST' });
    } catch (err) {
      toast.error(err.message);
    }
  };

  // The pretend provider (development only): play the call through
  const pretend = async (event, durationSec = 0) => {
    try {
      setCall(await api(`/api/phone/calls/${call.id}/simulate`, { method: 'POST', body: { event, durationSec } }));
      if (event === 'ended') onEnded?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const live = call && !call.settled_at;
  const talking = call?.answered_at ? Math.max(0, Math.round((now - new Date(call.answered_at.replace(' ', 'T')).getTime()) / 1000)) : 0;

  return (
    <section className="card dialler">
      <form className="dialler__form" onSubmit={dial}>
        <input
          className="field__input dialler__number"
          inputMode="tel"
          placeholder="Number to call, e.g. 0803 123 4567"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          disabled={live}
          aria-label="Number to call"
        />
        <button type="submit" className="btn btn--success" disabled={busy || live || !to.trim() || !usable}>
          <Phone size={18} /> Call
        </button>
      </form>
      <p className="dialler__how">
        {line.callMode === 'phone' ? <Smartphone size={14} /> : <Monitor size={14} />}
        {line.callMode === 'phone' ? `Workard rings your phone (${showNumber(line.mobile)}) first, then the customer` : 'You talk through this browser (headset recommended)'}
        <span>· extension {line.extension}</span>
        {!line.canCallOut && <span>· your line takes incoming calls only</span>}
      </p>

      {call && (
        <div className={`dialler__call ${live ? 'is-live' : ''}`}>
          <div>
            <strong>{otherParty(call)}</strong>
            <span className="muted">{showNumber(call.to_number)}</span>
          </div>
          <Badge tone={CALL_STATUS[call.status]?.tone}>{CALL_STATUS[call.status]?.label || call.status}</Badge>
          <span className="dialler__time">{call.settled_at ? duration(call.duration_sec) : call.answered_at ? duration(talking) : ''}</span>
          {live && (
            <button type="button" className="btn btn--danger btn--sm" onClick={hangup}><PhoneOff size={16} /> Hang up</button>
          )}
          {!live && <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCall(null)}>Close</button>}
        </div>
      )}

      {live && phone.provider === 'fake' && (
        <div className="dialler__pretend">
          <span>Pretend network (development only):</span>
          {!call.answered_at && <button type="button" className="btn btn--outline btn--sm" onClick={() => pretend('answered')}>They answer</button>}
          <button type="button" className="btn btn--outline btn--sm" onClick={() => pretend('ended', 95)}>Call ends after 1:35</button>
        </div>
      )}
    </section>
  );
}
