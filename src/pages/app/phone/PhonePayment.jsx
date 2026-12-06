import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../../../api/client.js';
import './PhonePayment.css';

// Paystack sends the owner back here after paying for calling credit or the add-on:
// /phone/payment?reference=wkphone_…   The server checks the payment with Paystack.
export default function PhonePayment() {
  const [state, setState] = useState({ phase: 'checking' }); // checking | paid | failed | pending

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('reference');
    if (!reference) {
      setState({ phase: 'failed', message: 'No payment reference was returned.' });
      return undefined;
    }
    let tries = 0;
    let timer;
    const check = async () => {
      tries += 1;
      try {
        const r = await api('/api/phone/payments/verify', { method: 'POST', body: { reference } });
        if (r.status === 'paid') setState({ phase: 'paid', kind: r.kind });
        else if (r.status === 'failed') setState({ phase: 'failed', message: 'The payment was not completed. No money was taken.' });
        else if (tries < 6) {
          setState({ phase: 'pending' });
          timer = setTimeout(check, 3000);
        } else setState({ phase: 'pending', final: true });
      } catch (err) {
        setState({ phase: 'failed', message: err.message });
      }
    };
    check();
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="phone-payment card card__body">
      {['checking', 'pending'].includes(state.phase) && (
        <>
          <span className="page-loader__spinner" />
          <h1>{state.phase === 'checking' ? 'Confirming your payment…' : 'Waiting for Paystack'}</h1>
          {state.final && <p className="muted">Paystack is still processing it. It will show on the Phone page as soon as it’s confirmed.</p>}
        </>
      )}
      {state.phase === 'paid' && (
        <>
          <CheckCircle2 size={40} className="phone-payment__ok" />
          <h1>{state.kind === 'topup' ? 'Calling credit added' : 'Business Phone is on'}</h1>
          <p className="muted">{state.kind === 'topup' ? 'Your team can keep calling.' : 'Your business number is being set up.'}</p>
        </>
      )}
      {state.phase === 'failed' && (
        <>
          <XCircle size={40} className="phone-payment__fail" />
          <h1>Payment not completed</h1>
          <p className="muted">{state.message}</p>
        </>
      )}
      {state.phase !== 'checking' && <Link className="btn btn--primary" to={state.kind === 'topup' ? '/phone?tab=wallet' : '/phone'}>Back to Phone</Link>}
    </div>
  );
}
