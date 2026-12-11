import { Link } from 'react-router-dom';
import {
  Megaphone,
  Video,
  AlertTriangle,
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  CalendarClock,
  Contact,
  Scale,
  Wallet,
  CalendarDays,
  CalendarX,
  ClipboardCheck,
  UserPlus,
  Clock,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import HolidayCard from '../../components/HolidayCard.jsx';
import ReportsDueCard from '../../components/ReportsDueCard.jsx';
import ClockCard from '../../components/ClockCard.jsx';
import Avatar from '../../components/Avatar.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDate, formatMoneyShort, formatTime, fullName, timeAgo, todayString } from '../../utils/format.js';
import { JoinButton } from './meetings/Meetings.jsx';
import { joinState } from './meetings/meetingTime.js';
import FollowUpList from '../../components/FollowUpList.jsx';
import TaskList from '../../components/TaskList.jsx';
import './Dashboard.css';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// What a manager sees: numbers for the people in their scope
function TeamOverview() {
  const { data, loading, error, reload } = useApi('/api/dashboard');
  if (loading) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  if (error) return <p className="form__alert">{error}</p>;

  const { headcount, today, needsAttention, byDepartment, recentClockIns, upcomingLeave, scope, money, customers, tasks, reviews } = data;
  const maxDept = Math.max(1, ...byDepartment.map((d) => d.total));
  const teamOverdue = tasks?.team ? tasks.team.overdue - tasks.mine.overdue : 0; // other people's overdue tasks
  // Approvals other than leave / clock-ins (schedule changes, loans, resignations…)
  const otherApprovals = Math.max(0, (needsAttention.approvals || 0) - needsAttention.pendingLeave - needsAttention.flaggedClockIns);
  const attention = needsAttention.pendingLeave + needsAttention.flaggedClockIns + otherApprovals + Math.max(0, teamOverdue) + (reviews?.toWrite || 0);

  return (
    <>
      <div className="dash__heading">
        <h2>Today at a glance</h2>
        {scope !== 'all' && <span className="muted">Showing your {scope}</span>}
        <button type="button" className="link-btn" onClick={reload}>Refresh</button>
      </div>

      <div className="dash__stats">
        <StatCard icon={Users} label="Employees" value={headcount} hint="active" to="/employees" />
        <StatCard icon={UserCheck} tone="green" label="Present" value={today.present} hint={`${today.attendanceRate}% attendance`} to="/attendance?tab=register" />
        <StatCard icon={Clock} tone="amber" label="Late" value={today.late} to="/attendance?tab=register" />
        <StatCard icon={CalendarDays} tone="blue" label="On leave" value={today.onLeave} to="/leave?tab=approvals" />
        <StatCard icon={UserX} tone="red" label="Not clocked in" value={today.absent} to="/attendance?tab=register" />
      </div>

      {attention > 0 && (
        <div className="dash__attention">
          <AlertTriangle size={20} />
          <div>
            <strong>Needs your attention</strong>
            <span>
              {needsAttention.pendingLeave > 0 && (
                <Link to="/leave?tab=approvals">{needsAttention.pendingLeave} leave request(s) waiting</Link>
              )}
              {needsAttention.flaggedClockIns > 0 && (
                <Link to="/attendance?tab=flagged">{needsAttention.flaggedClockIns} flagged clock-in(s) to review</Link>
              )}
              {otherApprovals > 0 && <Link to="/approvals">{otherApprovals} other approval(s) waiting for you</Link>}
              {teamOverdue > 0 && <Link to="/tasks?tab=team">{teamOverdue} overdue task(s) in your team</Link>}
              {reviews?.toWrite > 0 && <Link to="/reviews?tab=team">{reviews.toWrite} performance review(s) to write</Link>}
            </span>
          </div>
        </div>
      )}

      {(money || customers) && (
        <>
          <div className="dash__heading">
            <h2>Business this month</h2>
          </div>
          <div className="dash__stats dash__stats--money">
            {money?.revenueKobo !== undefined && (
              <StatCard icon={ArrowDownCircle} tone="blue" label="Money in" value={formatMoneyShort(money.revenueKobo)} to="/finance" />
            )}
            {money?.expensesKobo !== undefined && (
              <StatCard icon={ArrowUpCircle} tone="amber" label="Money out" value={formatMoneyShort(money.expensesKobo)} to="/finance?tab=entries" />
            )}
            {money?.profitKobo !== undefined && (
              <StatCard icon={Scale} tone={money.profitKobo >= 0 ? 'green' : 'red'} label={money.profitKobo >= 0 ? 'Profit' : 'Loss'} value={formatMoneyShort(Math.abs(money.profitKobo))} to="/finance" />
            )}
            {money && (
              <StatCard icon={Wallet} tone="red" label="Customers owe" value={formatMoneyShort(money.outstandingKobo)} hint={money.overdueCount ? `${money.overdueCount} overdue` : 'none overdue'} to="/invoices?filter=unpaid" />
            )}
            {customers && (
              <StatCard
                icon={Contact}
                tone="blue"
                label="Customers"
                value={customers.byStage.customer || 0}
                hint={`${(customers.byStage.lead || 0) + (customers.byStage.prospect || 0)} leads & prospects`}
                to="/customers"
              />
            )}
          </div>
          {customers && (customers.followUpsDue > 0 || customers.openCases > 0) && (
            <div className="dash__attention dash__attention--info">
              <CalendarClock size={20} />
              <div>
                <strong>Customers waiting on you</strong>
                <span>
                  {customers.followUpsDue > 0 && <Link to="/customers?tab=follow-ups">{customers.followUpsDue} follow-up(s) due</Link>}
                  {customers.openCases > 0 && <Link to="/customers?tab=cases">{customers.openCases} open enquiry/complaint(s)</Link>}
                </span>
              </div>
            </div>
          )}
        </>
      )}

      <div className="dash__grid">
        <section className="card">
          <header className="card__header">
            <h2>Latest clock-ins</h2>
            <Link to="/attendance?tab=register" className="link-btn">Register <ArrowRight size={14} /></Link>
          </header>
          {recentClockIns.length === 0 ? (
            <EmptyState icon={Clock} title="No one has clocked in yet today" />
          ) : (
            <ul className="dash__list">
              {recentClockIns.map((r) => (
                <li key={r.id}>
                  <Link to={`/employees/${r.employee_id}`} className="person">
                    <Avatar name={fullName(r)} src={r.photo_url} size={34} />
                    <span>
                      <strong>{fullName(r)}</strong>
                      <span>{r.job_title || '-'}</span>
                    </span>
                  </Link>
                  <span className="dash__time">
                    {formatTime(r.clock_in_at)}
                    {r.review_status === 'pending' ? <Badge status="flagged" /> : r.is_late ? <Badge status="late" /> : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <header className="card__header">
            <h2>Upcoming leave</h2>
            <Link to="/leave?tab=approvals" className="link-btn">All leave <ArrowRight size={14} /></Link>
          </header>
          {upcomingLeave.length === 0 ? (
            <EmptyState icon={CalendarX} title="No approved leave coming up" />
          ) : (
            <ul className="dash__list">
              {upcomingLeave.map((l) => (
                <li key={l.id}>
                  <span className="person">
                    <Avatar name={fullName(l)} src={l.photo_url} size={34} />
                    <span>
                      <strong>{fullName(l)}</strong>
                      <span>{l.leave_type} · {l.days} day(s)</span>
                    </span>
                  </span>
                  <span className="dash__time muted">
                    {formatDate(l.start_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <header className="card__header">
            <h2>People by department</h2>
          </header>
          <div className="card__body dash__bars">
            {byDepartment.map((d) => (
              <div key={d.name} className="dash__bar">
                <span>
                  {d.name} <strong>{d.total}</strong>
                </span>
                <div><i style={{ width: `${(d.total / maxDept) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

// Today's meetings, with a Join button when the room is open
function TodaysMeetings() {
  const today = todayString();
  const { data } = useApi(`/api/meetings?from=${today}&to=${today}`);
  const upcoming = (data || []).filter((m) => joinState(m).state !== 'over');
  if (!upcoming.length) return null;
  return (
    <section className="card dash__news dash__meetings">
      <header className="card__header">
        <h2><Video size={18} /> Today’s meetings</h2>
        <Link to="/meetings" className="link-btn">Calendar <ArrowRight size={14} /></Link>
      </header>
      <ul className="dash__list">
        {upcoming.map((m) => (
          <li key={`${m.meetingId}-${m.date}`}>
            <Link to={`/meetings/${m.meetingId}?date=${m.date}`} className="dash__assigned-link">
              <strong>{m.startsAt.slice(11, 16)} · {m.title}</strong>
              <span className="muted">{m.audienceName || 'Invited people'} · {m.durationMinutes} min{m.isStandup ? ' · stand-up' : ''}</span>
            </Link>
            <JoinButton occ={m} small />
          </li>
        ))}
      </ul>
    </section>
  );
}

// New announcements you haven't opened yet
function NewAnnouncements() {
  const { data } = useApi('/api/announcements/unseen');
  if (!data?.length) return null;
  return (
    <section className="card dash__news">
      <header className="card__header">
        <h2><Megaphone size={18} /> New announcements</h2>
        <Link to="/announcements" className="link-btn">Open <ArrowRight size={14} /></Link>
      </header>
      <ul className="dash__list">
        {data.map((a) => (
          <li key={a.id}>
            <Link to={`/announcements#post-${a.id}`} className="dash__assigned-link">
              <strong>{a.title}</strong>
              <span className="muted">{a.author_name} → {a.audience_name} · {timeAgo(a.created_at)}</span>
            </Link>
            {a.needs_ack === 1 && <span className="dash__ack">Please confirm</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// Leads & customers someone gave you   and who, so you know who to ask
function AssignedToMe() {
  const { data } = useApi('/api/customers/assigned-to-me');
  if (!data?.length) return null;
  return (
    <section className="card dash__assigned">
      <header className="card__header">
        <h2>Assigned to you</h2>
        <Link to="/customers" className="link-btn">My customers <ArrowRight size={14} /></Link>
      </header>
      <ul className="dash__list">
        {data.map((c) => (
          <li key={c.id}>
            <Link to={`/customers/${c.id}`} className="dash__assigned-link">
              <strong>{c.name}</strong>
              <span className="muted">Assigned by {c.assigned_by_name} · {formatDate(c.assigned_at)}</span>
            </Link>
            <Badge status={c.stage} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// Staff who handle customers see what they need to follow up today
function MyFollowUps() {
  const { data, reload } = useApi('/api/customers/follow-ups');
  if (!data) return null;
  return (
    <section className="card">
      <header className="card__header">
        <h2>My customer follow-ups</h2>
        <Link to="/customers?tab=follow-ups" className="link-btn">All <ArrowRight size={14} /></Link>
      </header>
      <FollowUpList items={data.slice(0, 5)} onChange={reload} compact />
    </section>
  );
}

// Everyone: open tasks (overdue & today first) + any review waiting on them
function MyTasks({ withReviews }) {
  const { data, reload } = useApi('/api/tasks?view=mine&status=open&limit=5');
  const { data: reviews } = useApi(withReviews ? '/api/reviews?view=mine&status=open' : null);
  const waiting = (reviews || []).filter((r) => ['self_review', 'acknowledgement'].includes(r.status));
  if (!data) return null;
  return (
    <section className="card dash__tasks">
      <header className="card__header">
        <h2>My tasks {data.total > 0 && <span className="muted">· {data.total} open</span>}</h2>
        <Link to="/tasks" className="link-btn">All <ArrowRight size={14} /></Link>
      </header>
      {waiting.map((r) => (
        <Link key={r.id} to={`/reviews/${r.id}`} className="dash__review-due">
          <ClipboardCheck size={16} />
          {r.status === 'self_review' ? 'Rate yourself for your performance review' : 'Your performance review is ready. Read & confirm'}
          <ArrowRight size={14} />
        </Link>
      ))}
      <TaskList tasks={data.tasks} onChange={reload} compact />
    </section>
  );
}

// A new joiner's onboarding checklist (until it's finished)
function MyOnboarding() {
  const { data } = useApi('/api/onboarding/mine');
  if (!data || data.status !== 'in_progress') return null;
  const mine = data.items.filter((i) => i.owner === 'new_joiner');
  const done = mine.filter((i) => i.done_at).length;
  return (
    <Link to={`/onboarding/${data.id}`} className="card dash__onboarding">
      <span className="dash__onboarding-icon"><UserPlus size={22} /></span>
      <span>
        <strong>Welcome aboard! Finish your onboarding</strong>
        <small>{done} of {mine.length} steps done</small>
        <span className="dash__onboarding-bar"><span style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%` }} /></span>
      </span>
      <ArrowRight size={18} />
    </Link>
  );
}

// What everyone sees: own leave balances
function MyLeaveSummary() {
  const { data } = useApi('/api/me/leave');
  if (!data) return null;
  return (
    <section className="card">
      <header className="card__header">
        <h2>My leave balance</h2>
        <Link to="/leave" className="link-btn">Request leave <ArrowRight size={14} /></Link>
      </header>
      <div className="card__body dash__balances">
        {data.balances.map((b) => (
          <div key={b.leaveTypeId}>
            <strong>{b.remaining}</strong>
            <span>{b.name}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { user, employee, organization, can, subscription } = useAuth();
  const has = (feature) => subscription?.features.includes(feature);
  const firstName = employee?.firstName || user?.fullName?.split(' ')[0];

  return (
    <div className="dash">
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        subtitle={`${organization?.name} · ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`}
      />

      <HolidayCard />
      {employee && <ClockCard />}
      {employee && has('reports') && <ReportsDueCard />}
      <TodaysMeetings />
      <NewAnnouncements />
      {employee && <MyOnboarding />}
      {employee && has('tasks') && <MyTasks withReviews={has('reviews')} />}
      {employee && has('crm') && can('customers.view') && <AssignedToMe />}

      {can('dashboard.view') ? (
        <TeamOverview />
      ) : (
        <div className="dash__mine">
          {employee && <MyLeaveSummary />}
          {can('customers.view') && has('crm') && <MyFollowUps />}
        </div>
      )}
    </div>
  );
}
