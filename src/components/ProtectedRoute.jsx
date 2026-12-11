import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Lock, PauseCircle, ShieldAlert, Sparkles } from 'lucide-react';
import { FEATURE_NAMES, FEATURE_PLAN, planById } from '../config/plans.js';
import { useAuth } from '../context/AuthContext.jsx';
import EmptyState from './EmptyState.jsx';

function Loader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="page-loader__spinner" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

// Logged-in users only. While the plan is unpaid or expired, only the billing pages open.
// The company was suspended by Workard: nothing works, say why and how to sort it out
function Suspended() {
  const { suspendedMessage, logout } = useAuth();
  return (
    <div className="suspended">
      <div className="card suspended__card">
        <ShieldAlert size={36} />
        <h1>This account is suspended</h1>
        <p>{suspendedMessage || 'Workard has suspended this company’s account.'}</p>
        <p className="muted">Your data is kept safe. Write to <a href="mailto:hello@workard.com">hello@workard.com</a> and we’ll help.</p>
        <button type="button" className="btn btn--outline" onClick={() => logout().then(() => window.location.assign('/login'))}>Log out</button>
      </div>
    </div>
  );
}

// The company's plan has lapsed. Staff aren't told about plans or payments, only that
// Workard is paused for now; the owner sees the billing page.
function Paused() {
  const { organization, reloadSession } = useAuth();
  return (
    <div className="suspended">
      <div className="card suspended__card">
        <PauseCircle size={36} />
        <h1>Workard is paused for {organization?.name}</h1>
        <p>The owner of the company has been told and can switch it back on. Your work is kept safe.</p>
        <button type="button" className="btn btn--outline" onClick={() => reloadSession().catch(() => {})}>Check again</button>
      </div>
    </div>
  );
}

export default function ProtectedRoute() {
  const { status, subscription, role } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Loader />;
  if (status === 'suspended') return <Suspended />;
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (subscription && !subscription.usable) {
    if (!role?.isOwner) return <Paused />;
    if (!location.pathname.startsWith('/billing')) return <Navigate to="/billing" replace />;
  }
  return <Outlet />;
}

// Shows the page only if the organisation's plan includes this feature
// The company's details may be out of date (e.g. it was upgraded, or Workard was updated
// since this person logged in), so check with the server once before saying no.
// Only owners are told about plans; everyone else just hears it isn't switched on.
export function RequireFeature({ feature, children }) {
  const { subscription, role, organization, reloadSession } = useAuth();
  const included = subscription?.features.includes(feature);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (included || checked) return;
    reloadSession()
      .catch(() => {})
      .finally(() => setChecked(true));
  }, [included, checked, reloadSession]);

  if (included) return children;
  if (!checked) return <Loader />;
  if (!role?.isOwner) {
    return (
      <EmptyState
        icon={Lock}
        title={`${FEATURE_NAMES[feature]} isn’t switched on`}
        text={`${organization?.name || 'Your company'} doesn’t use ${FEATURE_NAMES[feature].toLowerCase()} in Workard yet. Ask an owner if you need it.`}
      />
    );
  }
  const plan = planById(FEATURE_PLAN[feature]);
  return (
    <EmptyState
      icon={Sparkles}
      title={`${FEATURE_NAMES[feature]} is on the ${plan?.name} plan`}
      text={`Your ${subscription?.planName} plan doesn’t include ${FEATURE_NAMES[feature].toLowerCase()}. Upgrade any time: you only pay the difference for the rest of your year.`}
      action={<Link to="/billing" className="btn btn--primary">See plans</Link>}
    />
  );
}

// Logged-out users only (login, sign up)
export function GuestRoute() {
  const { status } = useAuth();
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

// Shows the page only if the user has at least one of these permissions
export function RequirePermission({ anyOf, children }) {
  const { canAny } = useAuth();
  if (!canAny(...anyOf)) {
    return (
      <EmptyState
        icon={Lock}
        title="You don’t have access to this page"
        text="Ask your administrator if you need access."
      />
    );
  }
  return children;
}
