import { useEffect, useRef, useState } from 'react';
import { useScrollLock } from '../hooks/useScrollLock.js';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Megaphone,
  BarChart3,
  Video,
  FolderKanban,
  FolderOpen,
  HandCoins,
  Banknote,
  Lock,
  UserPlus,
  CreditCard,
  ClipboardCheck,
  ClipboardList,
  Receipt,
  CalendarDays,
  ChevronDown,
  Clock,
  FileText,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Phone,
  Settings,
  UserCircle,
  Users,
  Wallet,
  X,
  Contact,
  Eye,
  DoorOpen,
  Mail,
  Inbox,
  Network,
  Target,
  MessagesSquare,
  Briefcase,
  UsersRound,
  Landmark,
  MessageCircle,
  Stamp,
} from 'lucide-react';
import Logo from './Logo.jsx';
import NotificationBell from './NotificationBell.jsx';
import Avatar from './Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import { ChatProvider, useChat } from '../context/ChatContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import './AppLayout.css';

// The sidebar: a few headings that open to show their pages (one heading open at a time).
// A heading without `items` is a plain link. `anyOf` = only shown to people with one of these permissions.
// `feature` = the plan must include it; if not, owners see it with a lock (it opens the plans page).
const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    group: 'Work',
    icon: Briefcase,
    items: [
      { to: '/tasks', label: 'Tasks', icon: ListChecks, feature: 'tasks' },
      { to: '/projects', label: 'Projects', icon: FolderKanban, feature: 'tasks' },
      { to: '/meetings', label: 'Meetings', icon: Video },
      { to: '/goals', label: 'Goals', icon: Target, feature: 'reviews' }, // yearly targets (KPIs)
      { to: '/reviews', label: 'Reviews', icon: ClipboardCheck, feature: 'reviews' },
      { to: '/reports', label: 'Reports', icon: ClipboardList, feature: 'reports' },
      { to: '/resources', label: 'Team resources', icon: FolderOpen },
    ],
  },
  {
    group: 'People',
    icon: UsersRound,
    items: [
      { to: '/attendance', label: 'Attendance', icon: Clock },
      { to: '/leave', label: 'Leave', icon: CalendarDays },
      { to: '/employees', label: 'Employees', icon: Users, anyOf: ['employees.view'] },
      { to: '/organogram', label: 'Organogram', icon: Network }, // who reports to whom
      { to: '/onboarding', label: 'Onboarding', icon: UserPlus, anyOf: ['onboarding.manage'] },
      { to: '/offboarding', label: 'Offboarding', icon: DoorOpen, anyOf: ['onboarding.manage'] },
      { to: '/performance', label: 'Team performance', icon: BarChart3, anyOf: ['reviews.view'], feature: 'reviews' },
    ],
  },
  {
    group: 'Finance',
    icon: Landmark,
    items: [
      { to: '/invoices', label: 'Invoices', icon: FileText, anyOf: ['invoices.view'], feature: 'invoices' },
      { to: '/finance', label: 'Finance', icon: Wallet, anyOf: ['finance.view'], feature: 'finance' },
      { to: '/payroll', label: 'Payroll', icon: Banknote, anyOf: ['payroll.view'], feature: 'payroll' },
      { to: '/payslips', label: 'My payslips', icon: Receipt, employeeOnly: true, feature: 'payroll' },
    ],
  },
  { to: '/customers', label: 'Customers', icon: Contact, anyOf: ['customers.view'], feature: 'crm' },
  {
    group: 'Communication',
    icon: MessageCircle,
    items: [
      { to: '/mail', label: 'Mail', icon: Mail, feature: 'mail' },
      { to: '/chat', label: 'Chat', icon: MessagesSquare, feature: 'chat', badge: 'chat' }, // team chat: DMs & channels
      { to: '/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/phone', label: 'Phone', icon: Phone, feature: 'calls' },
    ],
  },
  {
    group: 'Requests & Approvals',
    icon: Stamp,
    items: [
      { to: '/requests', label: 'Requests', icon: HandCoins },
      { to: '/approvals', label: 'Approvals', icon: Inbox, badge: 'approvals' }, // waiting for my decision
    ],
  },
  { to: '/settings', label: 'Settings', icon: Settings, anyOf: ['organization.manage', 'roles.manage', 'audit.view', 'finance.manage', 'payroll.manage', 'payroll.approve', 'reviews.setup'] },
];

// Is this page (or one of its sub-pages, e.g. /employees/12) the one being viewed?
const isHere = (pathname, to) => pathname === to || pathname.startsWith(`${to}/`);


// The chat connection lives around the whole app (menu badge, notifications on any page)
export default function AppLayout() {
  return (
    <ChatProvider>
      <Layout />
    </ChatProvider>
  );
}

function Layout() {
  const { user, organization, organizations, employee, role, canAny, logout, switchOrganization, subscription, support } = useAuth();
  const has = (feature) => !feature || subscription?.features.includes(feature);
  const locked = subscription && !subscription.usable; // unpaid / expired: only billing works
  // Owners see a reminder in the last 30 days of the year (and during the grace days)
  const renewSoon = role?.isOwner && subscription && !subscription.isLegacy &&
    (subscription.status === 'grace' || (subscription.status === 'active' && subscription.daysLeft <= 30));
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const chat = useChat();
  // How many things are waiting for my decision (the Approvals badge), refreshed as I move around
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    api('/api/approvals/count').then((d) => setWaiting(d.count)).catch(() => {});
  }, [location.pathname]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const userMenuRef = useRef(null);

  useEffect(() => setMenuOpen(false), [location.pathname]);
  useScrollLock(menuOpen); // phones: the page behind the open menu stays still

  useEffect(() => {
    const close = (e) => userMenuRef.current && !userMenuRef.current.contains(e.target) && setUserMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // A Workard support visit ends by going back to the admin area
  const endSupport = async () => {
    const orgId = organization?.id;
    await logout();
    window.location.assign(`/admin/companies/${orgId}`);
  };

  const onLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const onSwitch = async (e) => {
    try {
      const s = await switchOrganization(Number(e.target.value));
      toast.success(`Switched to ${s.organization.name}`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Only what this person may use; staff only see what the company has (owners also see the rest, locked)
  const allowed = (item) =>
    (item.employeeOnly ? employee : !item.anyOf || canAny(...item.anyOf)) && (role?.isOwner || has(item.feature));
  const menu = NAV.map((entry) => (entry.items ? { ...entry, items: entry.items.filter(allowed) } : entry))
    .filter((entry) => (entry.items ? entry.items.length > 0 : allowed(entry)));

  // One heading open at a time: the one holding the page you're on, until you open another
  const currentGroup = menu.find((e) => e.items?.some((i) => isHere(location.pathname, i.to)))?.group || null;
  const [openGroup, setOpenGroup] = useState(currentGroup);
  useEffect(() => {
    if (currentGroup) setOpenGroup(currentGroup);
  }, [currentGroup]);

  const badgeCount = (badge) =>
    badge === 'approvals' ? waiting : badge === 'chat' && has('chat') ? chat.unread.conversations : 0;
  const badgeFor = (badge) => {
    const n = badgeCount(badge);
    if (!n) return null;
    const quiet = badge === 'chat' && !chat.unread.mentions;
    return <span className={`sidebar__badge ${quiet ? 'sidebar__badge--quiet' : ''}`}>{n}</span>;
  };
  // A closed heading shows its pages' counts added up, so nothing waiting gets hidden
  const groupBadge = (entry) => {
    const n = entry.items.reduce((sum, i) => sum + badgeCount(i.badge), 0);
    if (!n) return null;
    const loud = entry.items.some((i) => (i.badge === 'approvals' && waiting) || (i.badge === 'chat' && chat.unread.mentions));
    return <span className={`sidebar__badge ${loud ? '' : 'sidebar__badge--quiet'}`}>{n}</span>;
  };

  // One page in the menu (plan-locked pages show a lock and open the plans page)
  const menuLink = (item, sub = false) => {
    const Icon = item.icon;
    const lockedOut = !has(item.feature);
    return (
      <NavLink
        key={item.to}
        to={item.to}
        className={({ isActive }) => `sidebar__link ${sub ? 'sidebar__link--sub' : ''} ${lockedOut ? 'sidebar__link--locked' : ''} ${isActive ? 'is-active' : ''}`}
        title={lockedOut ? 'Not on your plan' : undefined}
      >
        <Icon size={sub ? 16 : 18} /> {item.label}
        {lockedOut ? <Lock size={13} className="sidebar__lock" /> : badgeFor(item.badge)}
      </NavLink>
    );
  };

  const otherUnread = (organizations || []).filter((o) => o.id !== organization?.id).reduce((sum, o) => sum + (o.unread || 0), 0);
  const displayName = employee ? `${employee.firstName} ${employee.lastName}` : user?.fullName;

  return (
    <div className={`app ${menuOpen ? 'app--menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar__brand">
          <Link to="/">
            <Logo variant="light" size={26} />
          </Link>
          <button type="button" className="sidebar__close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={22} />
          </button>
        </div>

        <nav className="sidebar__nav">
          {locked ? (
            role?.isOwner && <NavLink to="/billing" className="sidebar__link is-active"><CreditCard size={18} /> Plan & billing</NavLink>
          ) : (
            menu.map((entry) =>
              entry.items ? (
                <div key={entry.group} className={`sidebar__group ${openGroup === entry.group ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className={`sidebar__link sidebar__group-head ${entry.items.some((i) => isHere(location.pathname, i.to)) ? 'is-current' : ''}`}
                    aria-expanded={openGroup === entry.group}
                    onClick={() => setOpenGroup(openGroup === entry.group ? null : entry.group)}
                  >
                    <entry.icon size={18} />
                    <span className="sidebar__label">{entry.group}</span>
                    {/* closed with something waiting: the count takes the arrow's place */}
                    {(openGroup !== entry.group && groupBadge(entry)) || <ChevronDown size={16} className="sidebar__chevron" />}
                  </button>
                  <div className="sidebar__group-items">
                    <div>{entry.items.map((item) => menuLink(item, true))}</div>
                  </div>
                </div>
              ) : (
                menuLink(entry)
              )
            )
          )}
        </nav>

        <div className="sidebar__org">
          <span className="sidebar__org-label">Organisation</span>
          {organizations?.length > 1 ? (
            <select className="sidebar__org-select" value={organization?.id} onChange={onSwitch} aria-label="Switch organisation">
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.id !== organization?.id && o.unread ? ` (${o.unread} new)` : ''}
                </option>
              ))}
            </select>
          ) : (
            <strong>{organization?.name}</strong>
          )}
          {/* Something waiting in another company you work for */}
          {otherUnread > 0 && <span className="sidebar__org-news">{otherUnread} new in your other {organizations.length > 2 ? 'companies' : 'company'}</span>}
        </div>
      </aside>

      <div className="app__overlay" onClick={() => setMenuOpen(false)} aria-hidden="true" />

      <div className="app__main">
        <header className="topbar">
          <button type="button" className="topbar__menu" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <span className="topbar__org">{organization?.name}</span>
          {!locked && <NotificationBell />}

          <div className="topbar__user" ref={userMenuRef}>
            <button type="button" className="topbar__user-btn" onClick={() => setUserMenu((o) => !o)} aria-expanded={userMenu}>
              <Avatar name={displayName} src={employee?.photoUrl} size={34} />
              <span className="topbar__user-text">
                <strong>{displayName}</strong>
                <small>{role?.name}</small>
              </span>
              <ChevronDown size={16} />
            </button>
            {userMenu && (
              <div className="topbar__dropdown">
                {employee && (
                  <Link to={`/employees/${employee.id}`} onClick={() => setUserMenu(false)}>
                    <UserCircle size={16} /> My profile
                  </Link>
                )}
                {role?.isOwner && (
                  <Link to="/billing" onClick={() => setUserMenu(false)}>
                    <CreditCard size={16} /> Plan & billing
                  </Link>
                )}
                <button type="button" onClick={onLogout}>
                  <LogOut size={16} /> Log out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="app__content">
          {support && (
            <div className="app__support" role="status">
              <Eye size={16} />
              <span>
                You’re viewing <strong>{organization?.name}</strong> as Workard support: <strong>read-only</strong>, until{' '}
                {new Date(String(support.expiresAt).replace(' ', 'T')).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.
              </span>
              <button type="button" className="btn btn--sm btn--outline" onClick={endSupport}>Exit</button>
            </div>
          )}
          {role?.isOwner && subscription?.status === 'trial' && location.pathname !== '/billing' && (
            <div className="app__renew">
              {subscription.daysLeft + 1} day{subscription.daysLeft === 0 ? '' : 's'} left of your free {subscription.planName} trial.{' '}
              <Link to="/billing">Choose a plan</Link>
            </div>
          )}
          {renewSoon && location.pathname !== '/billing' && (
            <div className="app__renew">
              {subscription.status === 'grace'
                ? 'Your Workard plan has ended. Renew in the next few days to keep access.'
                : `Your ${subscription.planName} plan ends in ${subscription.daysLeft} day${subscription.daysLeft === 1 ? '' : 's'}.`}{' '}
              <Link to="/billing">Renew now</Link>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
