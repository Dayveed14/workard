import { useState } from 'react';
import { Building2, CreditCard, PhoneCall, PhoneIncoming, Mic, Users, Wallet } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import Field from '../../../components/Field.jsx';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatMoney } from '../../../utils/format.js';
import './PhoneIntro.css';

const naira = (kobo) => formatMoney(kobo, { decimals: false });

// Business Phone isn't on yet: what it does, what it costs, and (owners) how to start
export default function PhoneIntro({ phone, onChange }) {
  const p = phone.pricing; // owners only (null for everyone else)
  const settings = phone.settings || {};
  const hasDetails = Boolean(settings.businessName && settings.cacNumber && settings.businessAddress);

  return (
    <div className="phone-intro">
      <PageHeader title="Business Phone" subtitle="Your company’s own phone number, inside Workard." />

      <section className="card card__body phone-intro__what">
        <ul>
          <li><PhoneCall size={18} /> Call customers from Workard (in the browser, or Workard rings your own phone first)</li>
          <li><PhoneIncoming size={18} /> Incoming calls with a menu (“press 1 for Sales”), business hours and voicemail</li>
          <li><Users size={18} /> A line and extension for each staff member; missed calls go to the right people</li>
          <li><Mic size={18} /> Recordings, notes and manager reviews on every call, linked to the customer</li>
        </ul>
      </section>

      {phone.isOwner && (
        <>
      <section className="phone-intro__prices">
        <div className="card card__body">
          <h3>Business Phone</h3>
          <p className="phone-intro__price">{naira(p.monthlyFee)}<span> / month</span></p>
          <ul>
            <li>Your own Nigerian business number</li>
            <li>Up to {p.includedLines} staff lines ({naira(p.extraLineFee)}/month for each extra)</li>
            <li>{p.recordingIncludedMinutes.toLocaleString()} recorded minutes a month</li>
            <li>Call log, reviews and reports</li>
          </ul>
        </div>
        <div className="card card__body">
          <h3>Calling credit</h3>
          <p className="phone-intro__price">{naira(p.perMinute)}<span> / minute</span></p>
          <ul>
            <li>Same price to any Nigerian network</li>
            <li>Incoming calls {p.inboundPerMinute ? `${naira(p.inboundPerMinute)}/minute` : 'free'}</li>
            <li>“Call my phone” uses 2 minutes of credit per minute (two calls are connected)</li>
            <li>Top up from {naira(p.minTopUp)}. You only pay for what you use</li>
          </ul>
        </div>
      </section>
      <p className="muted phone-intro__vat">Card payments include {p.vatPercent}% VAT. Prepaid credit isn’t refundable.</p>
        </>
      )}

      {!phone.providerConnected && (
        <div className="card card__body phone-intro__soon">Business Phone is being connected to the phone network. You can fill in your details now; switching on opens shortly.</div>
      )}

      {phone.canManage ? (
        <>
          <BusinessDetails settings={settings} onSaved={onChange} />
          {phone.isOwner ? (
            hasDetails && <SwitchOn phone={phone} onChange={onChange} />
          ) : (
            <p className="muted">An owner switches Business Phone on and pays for it.</p>
          )}
        </>
      ) : (
        <p className="muted">Ask an owner of your company to switch Business Phone on.</p>
      )}
    </div>
  );
}

// Step 1: the registered business details (the phone network needs them for a number)
export function BusinessDetails({ settings, onSaved, compact = false }) {
  const toast = useToast();
  const [values, setValues] = useState({ businessName: settings.businessName || '', cacNumber: settings.cacNumber || '', businessAddress: settings.businessAddress || '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setValues((x) => ({ ...x, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      await api('/api/phone/business', { method: 'PUT', body: values });
      toast.success('Business details saved');
      onSaved();
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card card__body phone-intro__step" onSubmit={save}>
      {!compact && <h2><Building2 size={18} /> 1. Your registered business</h2>}
      <p className="muted">Nigerian numbers are given to registered businesses, so the phone network needs these once.</p>
      <div className="form__row">
        <Field label="Registered business name" name="businessName" error={errors.businessName}>
          <input id="businessName" className="field__input" value={values.businessName} onChange={(e) => set('businessName', e.target.value)} placeholder="Starr Group Ltd" />
        </Field>
        <Field label="CAC number" name="cacNumber" error={errors.cacNumber}>
          <input id="cacNumber" className="field__input" value={values.cacNumber} onChange={(e) => set('cacNumber', e.target.value)} placeholder="RC 1234567" />
        </Field>
      </div>
      <Field label="Business address" name="businessAddress" error={errors.businessAddress}>
        <input id="businessAddress" className="field__input" value={values.businessAddress} onChange={(e) => set('businessAddress', e.target.value)} placeholder="12 Aminu Kano Crescent, Wuse 2, Abuja" />
      </Field>
      <button type="submit" className="btn btn--outline" disabled={saving}>{saving ? 'Saving…' : 'Save details'}</button>
    </form>
  );
}

// Step 2 (owners): pay for the first month, by card or from calling credit
function SwitchOn({ phone, onChange }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const wallet = phone.wallet || { available: 0 };
  const fee = phone.monthlyFee;
  const withVat = fee + Math.round((fee * phone.pricing.vatPercent) / 100);

  const pay = async (from) => {
    setBusy(true);
    try {
      const r = await api('/api/phone/addon', { method: 'POST', body: { from } });
      if (r.authorizationUrl) window.location.href = r.authorizationUrl;
      else {
        toast.success('Business Phone is on. Your number is being set up.');
        onChange();
      }
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };

  return (
    <section className="card card__body phone-intro__step">
      <h2><CreditCard size={18} /> 2. Switch on</h2>
      <p>The first month is {naira(fee)} ({naira(withVat)} by card with VAT). It then renews each month from your calling credit.</p>
      <div className="row-actions">
        <button type="button" className="btn btn--primary" disabled={busy || !phone.providerConnected} onClick={() => pay('card')}>
          <CreditCard size={16} /> Pay {naira(withVat)} by card
        </button>
        <button type="button" className="btn btn--outline" disabled={busy || !phone.providerConnected || wallet.available < fee} onClick={() => pay('wallet')} title={wallet.available < fee ? 'Not enough calling credit' : ''}>
          <Wallet size={16} /> Pay from calling credit ({naira(wallet.available)})
        </button>
      </div>
      <p className="muted phone-intro__then">After switching on: top up calling credit, then give your staff their lines under Set-up.</p>
    </section>
  );
}
