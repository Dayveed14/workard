import { useEffect, useState } from 'react';
import Field from '../../components/Field.jsx';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatMoney } from '../../utils/format.js';

// Business Phone prices (on /admin/prices). Money in naira here, kobo on the server.
const FIELDS = [
  { key: 'monthlyFee', label: 'Add-on, per month', money: true, hint: 'Includes the company’s number' },
  { key: 'includedLines', label: 'Staff lines included' },
  { key: 'extraLineFee', label: 'Each extra line, per month', money: true },
  { key: 'perMinute', label: 'Outgoing calls, per minute', money: true, hint: 'Same to every network; “call my phone” uses 2×' },
  { key: 'inboundPerMinute', label: 'Incoming calls, per minute', money: true, hint: '0 = free' },
  { key: 'recordingIncludedMinutes', label: 'Recorded minutes included a month' },
  { key: 'recordingPerMinute', label: 'Each recorded minute over that', money: true },
  { key: 'minTopUp', label: 'Smallest top-up', money: true },
  { key: 'lowBalance', label: 'Warn owners below', money: true },
  { key: 'vatPercent', label: 'VAT %', decimal: true },
];
const toForm = (prices) => Object.fromEntries(FIELDS.map((f) => [f.key, String(f.money ? prices[f.key] / 100 : prices[f.key])]));
const toServer = (form) => Object.fromEntries(FIELDS.map((f) => [f.key, f.money ? Math.round(Number(form[f.key]) * 100) : f.decimal ? Number(form[f.key]) : Math.round(Number(form[f.key]))]));

export default function AdminPhonePricing() {
  const toast = useToast();
  const { data, setData } = useApi('/api/admin/phone-pricing');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setForm(toForm(data.prices));
  }, [data]);
  if (!data || !form) return null;

  const save = async () => {
    setBusy(true);
    try {
      setData(await api('/api/admin/phone-pricing', { method: 'PUT', body: { prices: toServer(form) } }));
      toast.success('Business Phone prices saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const reset = async () => {
    if (!window.confirm('Go back to the Business Phone prices in the code (config/phone.js)?')) return;
    setData(await api('/api/admin/phone-pricing', { method: 'DELETE' }));
    toast.success('Back to the defaults');
  };

  return (
    <section className="card card__body" style={{ marginTop: 20 }}>
      <h2 style={{ marginTop: 0 }}>Business Phone</h2>
      <div className="form__row" style={{ flexWrap: 'wrap' }}>
        {FIELDS.map((f) => (
          <Field key={f.key} label={`${f.label}${f.money ? ' (₦)' : ''}`} name={f.key} hint={`${f.hint ? `${f.hint}. ` : ''}Default ${f.money ? formatMoney(data.defaults[f.key], { decimals: false }) : data.defaults[f.key]}`}>
            <input id={f.key} className="field__input" inputMode="decimal" value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
          </Field>
        ))}
      </div>
      <ul className="adm-notes">
        <li>New prices apply straight away: the next call, top-up or renewal uses them. Calls already in progress keep their price.</li>
        <li>The fee per month is checked at each renewal against the company’s number of staff lines.</li>
      </ul>
      <div className="row-actions" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn--primary" disabled={busy} onClick={save}>Save Business Phone prices</button>
        <button type="button" className="btn btn--outline" onClick={reset}>Back to defaults</button>
      </div>
    </section>
  );
}
