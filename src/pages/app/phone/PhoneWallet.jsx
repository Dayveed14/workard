import { useState } from 'react';
import { CreditCard, RefreshCw, Wallet } from 'lucide-react';
import Badge from '../../../components/Badge.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import { api, toQuery } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatDate, formatDateTime, formatMoney } from '../../../utils/format.js';
import './PhoneWallet.css';

const naira = (kobo, decimals = false) => formatMoney(kobo, { decimals });
const PRESETS = [5000, 10000, 20000, 50000];
const KIND = { topup: 'Top-up', addon: 'Business Phone', call: 'Call', recording: 'Recording', adjustment: 'Adjustment' };

// Owners only: calling credit, the add-on's renewal, the statement and card payments
export default function PhoneWallet({ phone, onChange }) {
  const toast = useToast();
  const [amount, setAmount] = useState('20000');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const { data: statement } = useApi(`/api/phone/statement${toQuery({ page })}`);
  const w = phone.wallet;
  const p = phone.pricing;
  const credit = Math.round(Number(amount || 0) * 100);
  const vat = Math.round((credit * p.vatPercent) / 100);

  const topUp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api('/api/phone/topup', { method: 'POST', body: { amount: Number(amount) } });
      window.location.href = r.authorizationUrl;
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };
  const payAddon = async (from) => {
    setBusy(true);
    try {
      const r = await api('/api/phone/addon', { method: 'POST', body: { from } });
      if (r.authorizationUrl) window.location.href = r.authorizationUrl;
      else {
        toast.success('Business Phone renewed');
        onChange();
        setBusy(false);
      }
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };
  const autoRenew = async (on) => {
    try {
      await api('/api/phone/auto-renew', { method: 'PUT', body: { on } });
      onChange();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="phone-wallet">
      <div className="phone-wallet__top">
        <section className="card card__body phone-wallet__balance">
          <h2><Wallet size={16} /> Calling credit</h2>
          <p className={`phone-wallet__amount ${w.available < w.lowBalance ? 'is-low' : ''}`}>{naira(w.available, true)}</p>
          {w.held > 0 && <p className="muted">{naira(w.held, true)} held for calls in progress</p>}
          {w.available < w.lowBalance && <p className="phone-wallet__low">Running low. Calls pause when it can’t cover 2 minutes.</p>}
          <form className="phone-wallet__topup" onSubmit={topUp}>
            <div className="phone-wallet__presets">
              {PRESETS.map((n) => (
                <button key={n} type="button" className={`btn btn--sm ${Number(amount) === n ? 'btn--primary' : 'btn--outline'}`} onClick={() => setAmount(String(n))}>{naira(n * 100)}</button>
              ))}
            </div>
            <div className="phone-wallet__custom">
              <span>₦</span>
              <input className="field__input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} aria-label="Top-up amount in naira" />
              <button type="submit" className="btn btn--primary" disabled={busy || credit < p.minTopUp}><CreditCard size={16} /> Top up</button>
            </div>
            <p className="muted phone-wallet__vat">
              {credit >= p.minTopUp ? `Card charged ${naira(credit + vat, true)} (incl. ${p.vatPercent}% VAT). About ${Math.floor(credit / p.perMinute).toLocaleString()} minutes of calls.` : `The smallest top-up is ${naira(p.minTopUp)}.`}
            </p>
          </form>
        </section>

        <section className="card card__body phone-wallet__addon">
          <h2><RefreshCw size={16} /> Business Phone</h2>
          <p>
            <Badge tone={{ active: 'green', grace: 'amber', expired: 'red' }[phone.state]}>{{ active: 'Active', grace: 'Renewal due', expired: 'Stopped' }[phone.state]}</Badge>{' '}
            {phone.state === 'active' ? `Paid up to ${formatDate(phone.activeUntil)}` : phone.state === 'grace' ? `Calls stop after ${formatDate(phone.graceUntil)}` : 'Pay to start again'}
          </p>
          <p className="muted">{naira(phone.monthlyFee)} a month for {Math.max(phone.activeLines, 1)} line{phone.activeLines === 1 ? '' : 's'} ({p.includedLines} included).</p>
          {phone.renewalProblem && <p className="phone-wallet__low">{phone.renewalProblem}</p>}
          <label className="phone-wallet__check">
            <input type="checkbox" checked={phone.autoRenew} onChange={(e) => autoRenew(e.target.checked)} /> Renew each month from calling credit
          </label>
          <div className="row-actions">
            <button type="button" className="btn btn--outline btn--sm" disabled={busy} onClick={() => payAddon('wallet')}>Pay next month from credit</button>
            <button type="button" className="btn btn--outline btn--sm" disabled={busy} onClick={() => payAddon('card')}>Pay by card</button>
          </div>
          <p className="muted phone-wallet__vat">The next month can be paid from 7 days before it starts.</p>
        </section>
      </div>

      <section className="card">
        <header className="card__header"><h2>Statement</h2></header>
        {statement?.entries.length === 0 && <EmptyState icon={Wallet} title="Nothing yet" text="Top-ups, calls and renewals are listed here." />}
        {statement?.entries.length > 0 && (
          <div className="table-wrap">
            <table className="table phone-wallet__statement">
              <thead><tr><th>Date</th><th>What</th><th className="num">Amount</th><th className="num">Balance</th></tr></thead>
              <tbody>
                {statement.entries.map((e) => (
                  <tr key={e.id}>
                    <td>{formatDateTime(e.created_at)}</td>
                    <td><span className="phone-wallet__kind">{KIND[e.kind]}</span> {e.description}</td>
                    <td className={`num ${e.amount_kobo > 0 ? 'is-in' : ''}`}>{e.amount_kobo > 0 ? '+' : '−'}{naira(Math.abs(e.amount_kobo), true)}</td>
                    <td className="num">{naira(e.balance_after_kobo, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {statement?.pages > 1 && (
          <div className="pagination">
            <span>Page {statement.page} of {statement.pages}</span>
            <div>
              <button type="button" className="btn btn--outline btn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button type="button" className="btn btn--outline btn--sm" disabled={page >= statement.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        )}
      </section>

      {phone.payments?.length > 0 && (
        <section className="card">
          <header className="card__header"><h2>Card payments</h2></header>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>For</th><th className="num">Paid (incl. VAT)</th><th>Status</th></tr></thead>
              <tbody>
                {phone.payments.map((x) => (
                  <tr key={x.id}>
                    <td>{formatDateTime(x.created_at)}</td>
                    <td>{x.kind === 'topup' ? `Calling credit ${naira(x.credit_kobo)}` : 'Business Phone (1 month)'}</td>
                    <td className="num">{naira(x.amount_kobo, true)}</td>
                    <td><Badge tone={{ paid: 'green', pending: 'gray', failed: 'red' }[x.status]}>{x.status === 'pending' ? 'Not completed' : x.status === 'paid' ? 'Paid' : 'Failed'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
