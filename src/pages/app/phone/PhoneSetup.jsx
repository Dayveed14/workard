import { useState } from 'react';
import { Pencil, Plus, Trash2, Users, PhoneIncoming, Mic, Building2 } from 'lucide-react';
import Field from '../../../components/Field.jsx';
import Badge from '../../../components/Badge.jsx';
import Avatar from '../../../components/Avatar.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import LineModal from './LineModal.jsx';
import { BusinessDetails } from './PhoneIntro.jsx';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { WEEKDAYS, formatMoney } from '../../../utils/format.js';
import { RECORDING_MODES, showNumber } from './phoneFormat.js';
import './PhoneSetup.css';

// Set-up (owners & phone managers): staff lines, incoming calls, recording, business details
export default function PhoneSetup({ phone, onChange }) {
  const { data, reload } = useApi('/api/phone/lines');
  const settings = phone.settings;
  return (
    <div className="phone-setup">
      <Lines data={data} reload={() => { reload(); onChange(); }} recordingMode={settings.recordingMode} />
      <Incoming settings={settings} lines={data?.lines || []} onSaved={onChange} />
      <Recording settings={settings} onSaved={onChange} />
      <details className="card phone-setup__business">
        <summary><Building2 size={16} /> Registered business details</summary>
        <BusinessDetails settings={settings} onSaved={onChange} compact />
      </details>
    </div>
  );
}

function Lines({ data, reload, recordingMode }) {
  const toast = useToast();
  const [modal, setModal] = useState(null); // { line } | { line: null }
  const active = data?.lines.filter((l) => l.isActive).length || 0;
  const remove = async (l) => {
    if (!window.confirm(`Take ${l.name}’s phone line away? Their past calls are kept.`)) return;
    try {
      await api(`/api/phone/lines/${l.id}`, { method: 'DELETE' });
      toast.success('Line removed');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <section className="card">
      <header className="card__header">
        <h2><Users size={16} /> Staff lines</h2>
        <button type="button" className="btn btn--primary btn--sm" disabled={!data?.available.length} onClick={() => setModal({ line: null })}><Plus size={16} /> Add a line</button>
      </header>
      {data && (
        <p className="phone-setup__count">
          {active} of {data.included} included lines in use{active > data.included ? ` · ${active - data.included} extra` : ''}{active > data.included && data.extraLineFee ? ` at ${formatMoney(data.extraLineFee, { decimals: false })}/month each` : ''}
        </p>
      )}
      {data?.lines.length === 0 && <EmptyState icon={Users} title="No one has a line yet" text="Give staff a line so they can make and take calls. Each gets a short extension." />}
      {data?.lines.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Staff</th><th>Ext.</th><th>Calls ring</th><th>Can call out</th><th /></tr></thead>
            <tbody>
              {data.lines.map((l) => (
                <tr key={l.id} className={l.isActive ? '' : 'phone-setup__off'}>
                  <td>
                    <span className="phone-setup__who"><Avatar name={l.name} src={l.photoUrl} size={28} /> <span><strong>{l.name}</strong><small>{l.jobTitle || l.department || ''}</small></span></span>
                  </td>
                  <td>{l.extension}</td>
                  <td>{l.callMode === 'phone' ? `Their mobile (${showNumber(l.mobile)})` : 'In Workard'}</td>
                  <td>{l.canCallOut ? 'Yes' : <Badge tone="gray">Incoming only</Badge>}{!l.isActive && <> <Badge tone="gray">Off</Badge></>}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="icon-btn" aria-label={`Edit ${l.name}’s line`} onClick={() => setModal({ line: l })}><Pencil size={16} /></button>
                      <button type="button" className="icon-btn" aria-label={`Remove ${l.name}’s line`} onClick={() => remove(l)}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal && (
        <LineModal
          line={modal.line}
          available={data.available}
          recordingMode={recordingMode}
          extraLine={!modal.line && active >= data.included && data.extraLineFee ? data.extraLineFee : null}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}
    </section>
  );
}

const blankOption = (digit) => ({ digit: String(digit), label: '', employeeIds: [] });

function Incoming({ settings, lines, onSaved }) {
  const toast = useToast();
  const [greeting, setGreeting] = useState(settings.greeting || '');
  const [menu, setMenu] = useState(settings.menu || []);
  const [useHours, setUseHours] = useState(Boolean(settings.hours));
  const [hours, setHours] = useState(settings.hours || { days: [1, 2, 3, 4, 5], start: '08:00', end: '17:00' });
  const [voicemailOn, setVoicemailOn] = useState(settings.voicemailOn);
  const [saving, setSaving] = useState(false);

  const setOption = (i, changes) => setMenu((m) => m.map((o, n) => (n === i ? { ...o, ...changes } : o)));
  const togglePerson = (i, id) => setOption(i, { employeeIds: menu[i].employeeIds.includes(id) ? menu[i].employeeIds.filter((x) => x !== id) : [...menu[i].employeeIds, id] });
  const toggleDay = (d) => setHours((h) => ({ ...h, days: h.days.includes(d) ? h.days.filter((x) => x !== d) : [...h.days, d].sort() }));

  const save = async () => {
    setSaving(true);
    try {
      await api('/api/phone/settings', { method: 'PUT', body: { greeting, menu, hours: useHours ? hours : null, voicemailOn } });
      toast.success('Incoming calls saved');
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };
  const nextDigit = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => !menu.some((o) => o.digit === String(d)));

  return (
    <section className="card card__body phone-setup__incoming">
      <h2><PhoneIncoming size={16} /> Incoming calls</h2>
      <Field label="Greeting" name="greeting" hint="Read out when someone rings your number">
        <input id="greeting" className="field__input" value={greeting} onChange={(e) => setGreeting(e.target.value)} placeholder="Thank you for calling Starr Group." maxLength={300} />
      </Field>

      <div>
        <p className="field__label">Menu</p>
        <p className="muted phone-setup__hint">{menu.length ? 'Callers press a number to reach the right people.' : 'No menu: incoming calls ring everyone with a line.'}</p>
        {menu.map((o, i) => (
          <div key={o.digit} className="phone-setup__option">
            <div className="phone-setup__option-head">
              <span className="phone-setup__digit">Press {o.digit}</span>
              <input className="field__input" value={o.label} onChange={(e) => setOption(i, { label: e.target.value })} placeholder="Sales" aria-label={`Name for option ${o.digit}`} />
              <button type="button" className="icon-btn" aria-label={`Remove option ${o.digit}`} onClick={() => setMenu((m) => m.filter((_, n) => n !== i))}><Trash2 size={16} /></button>
            </div>
            <div className="phone-setup__people">
              <span className="muted">Rings:</span>
              {lines.filter((l) => l.isActive).map((l) => (
                <label key={l.employeeId} className={o.employeeIds.includes(l.employeeId) ? 'is-on' : ''}>
                  <input type="checkbox" checked={o.employeeIds.includes(l.employeeId)} onChange={() => togglePerson(i, l.employeeId)} /> {l.name}
                </label>
              ))}
              {!lines.length && <span className="muted">Give staff lines first.</span>}
            </div>
          </div>
        ))}
        {nextDigit && <button type="button" className="btn btn--outline btn--sm" onClick={() => setMenu((m) => [...m, blankOption(nextDigit)])}><Plus size={16} /> Add a menu option</button>}
      </div>

      <div>
        <label className="phone-setup__check"><input type="checkbox" checked={useHours} onChange={(e) => setUseHours(e.target.checked)} /> Business hours (outside them, callers hear you’re closed)</label>
        {useHours && (
          <div className="phone-setup__hours">
            <div className="phone-setup__days">
              {Object.entries(WEEKDAYS).map(([n, name]) => (
                <label key={n} className={hours.days.includes(Number(n)) ? 'is-on' : ''}>
                  <input type="checkbox" checked={hours.days.includes(Number(n))} onChange={() => toggleDay(Number(n))} /> {name.slice(0, 3)}
                </label>
              ))}
            </div>
            <input type="time" className="field__input" value={hours.start} onChange={(e) => setHours({ ...hours, start: e.target.value })} aria-label="Opens" />
            <span>to</span>
            <input type="time" className="field__input" value={hours.end} onChange={(e) => setHours({ ...hours, end: e.target.value })} aria-label="Closes" />
          </div>
        )}
      </div>
      <label className="phone-setup__check"><input type="checkbox" checked={voicemailOn} onChange={(e) => setVoicemailOn(e.target.checked)} /> Voicemail when nobody answers (or you’re closed)</label>
      <button type="button" className="btn btn--primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save incoming calls'}</button>
    </section>
  );
}

function Recording({ settings, onSaved }) {
  const toast = useToast();
  const [mode, setMode] = useState(settings.recordingMode);
  const [days, setDays] = useState(settings.recordingRetentionDays);
  const save = async () => {
    try {
      await api('/api/phone/settings', { method: 'PUT', body: { recordingMode: mode, recordingRetentionDays: Number(days) } });
      toast.success('Recording saved');
      onSaved();
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <section className="card card__body phone-setup__recording">
      <h2><Mic size={16} /> Recording</h2>
      <div className="form__row">
        <Field label="Which calls" name="recordingMode">
          <select id="recordingMode" className="field__input" value={mode} onChange={(e) => setMode(e.target.value)}>
            {Object.entries(RECORDING_MODES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </Field>
        <Field label="Keep recordings for" name="retention">
          <select id="retention" className="field__input" value={days} onChange={(e) => setDays(e.target.value)}>
            {[30, 90, 180, 365].map((d) => <option key={d} value={d}>{d === 365 ? '1 year' : `${d} days`}</option>)}
          </select>
        </Field>
      </div>
      <p className="muted phone-setup__hint">Callers hear that calls may be recorded. Recorded minutes over the monthly allowance are charged to the calling credit.{mode === 'selected' ? ' Choose who is recorded on each staff line.' : ''}</p>
      <button type="button" className="btn btn--primary" onClick={save}>Save recording</button>
    </section>
  );
}
