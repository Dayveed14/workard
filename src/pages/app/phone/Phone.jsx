import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, PhoneCall } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import Tabs from '../../../components/Tabs.jsx';
import PhoneIntro from './PhoneIntro.jsx';
import Dialler from './Dialler.jsx';
import CallLog from './CallLog.jsx';
import PhoneSetup from './PhoneSetup.jsx';
import PhoneWallet from './PhoneWallet.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { formatDate } from '../../../utils/format.js';
import { showNumber } from './phoneFormat.js';
import './Phone.css';

// /phone   Business Phone: calls, set-up (phone managers) and the wallet (owners)
export default function Phone() {
  const { data, loading, error, reload } = useApi('/api/phone');
  const [params, setParams] = useSearchParams();
  const [calls, setCalls] = useState(0); // bumps when a call ends, so the log reloads

  if (loading && !data) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  if (error) return <p className="muted">{error}</p>;

  // Not switched on yet: what it is, what it costs, how to start
  if (data.state === 'off') return <PhoneIntro phone={data} onChange={reload} />;

  const tabs = [
    { id: 'calls', label: 'Calls' },
    data.canManage && { id: 'setup', label: 'Set-up' },
    data.isOwner && { id: 'wallet', label: 'Wallet & billing' },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'calls';

  return (
    <div className="phone">
      <PageHeader
        title="Phone"
        subtitle={data.number ? `Your business number: ${showNumber(data.number)}` : 'Getting your business number…'}
      />
      <PhoneBanner phone={data} onWallet={() => setParams({ tab: 'wallet' })} />
      <Tabs tabs={tabs} active={tab} onChange={(id) => setParams({ tab: id })} />
      {tab === 'calls' && (
        <>
          {data.myLine ? (
            <Dialler phone={data} onEnded={() => setCalls((n) => n + 1)} />
          ) : (
            <div className="card phone__no-line">
              <PhoneCall size={18} />
              <span>{data.canManage ? 'Give yourself a phone line under Set-up to make calls.' : 'You don’t have a phone line yet. Ask whoever manages the phone to give you one.'}</span>
            </div>
          )}
          <CallLog phone={data} reloadKey={calls} />
        </>
      )}
      {tab === 'setup' && <PhoneSetup phone={data} onChange={reload} />}
      {tab === 'wallet' && <PhoneWallet phone={data} onChange={reload} />}
    </div>
  );
}

// Things that stop (or will soon stop) calls
function PhoneBanner({ phone, onWallet }) {
  let text = null;
  if (!phone.providerConnected) text = 'Business Phone isn’t connected to the phone network yet. Calls will work once Workard connects it.';
  else if (phone.state === 'expired') text = phone.isOwner ? 'Business Phone has stopped because it wasn’t renewed. Pay for the month to start calling again.' : 'Business Phone has stopped. Ask an owner to renew it.';
  else if (phone.state === 'grace') text = phone.isOwner ? `Renewal is due. Calls stop after ${formatDate(phone.graceUntil)} unless it’s paid.` : `Business Phone needs renewing by ${formatDate(phone.graceUntil)}.`;
  else if (phone.numberStatus !== 'active') text = 'Your business number is being set up. We’ll let you know when it’s ready.';
  else if (phone.lowCredit) text = phone.isOwner ? 'Calls are paused: the calling credit has run out. Top up to continue.' : 'Outgoing calls are paused until an owner tops up the calling credit.';
  if (!text) return null;
  return (
    <div className="phone__banner" role="status">
      <AlertTriangle size={18} />
      <span>{text}</span>
      {phone.isOwner && ['expired', 'grace'].includes(phone.state) && <button type="button" className="btn btn--sm btn--primary" onClick={onWallet}>Renew</button>}
      {phone.isOwner && phone.lowCredit && phone.state === 'active' && <button type="button" className="btn btn--sm btn--primary" onClick={onWallet}>Top up</button>}
    </div>
  );
}
