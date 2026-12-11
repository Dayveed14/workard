import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Target } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import Tabs from '../../../components/Tabs.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import GoalCard from './GoalCard.jsx';
import TeamGoals from './TeamGoals.jsx';
import KpiSetup from './KpiSetup.jsx';
import './Goals.css';

// Goals & KPIs
//   My goals   what I'm measured on this year, my target each period, results so far
//   My team    my people's targets; I can give one of them their own target (HR approves)
//   Set KPIs   HR: each department's KPIs for the year (with suggestions)
function MyGoals({ year }) {
  const { data, loading, error } = useApi(`/api/goals/mine?year=${year}`);
  if (loading && !data) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  if (error) return <EmptyState title="Goals aren’t available" text={error} />;
  if (!data.kpis.length) {
    return <EmptyState icon={Target} title={`No goals set for ${year} yet`} text="HR sets each department’s KPIs. Once they do, your targets for each period appear here." />;
  }
  return (
    <>
      {data.startDate && (
        <p className="goals__note">You joined on {new Date(data.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, so your targets start then (a share of the first {data.frequency === 'quarterly' ? 'quarter' : 'month'}).</p>
      )}
      <div className="goals__list">
        {data.kpis.map((k) => <GoalCard key={k.id} kpi={k} year={year} />)}
      </div>
    </>
  );
}

export default function Goals() {
  const { can, employee, role } = useAuth();
  const [params, setParams] = useSearchParams();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(Number(params.get('year')) || thisYear);
  const isHr = can('reviews.setup') || can('people.hr') || role?.isOwner;
  const { data: team } = useApi(`/api/goals/team?year=${year}`);

  const tabs = [
    employee && { id: 'mine', label: 'My goals' },
    (team?.people?.length > 0 || isHr) && { id: 'team', label: isHr ? 'Everyone' : 'My team', count: team?.people?.filter((p) => p.kpis.some((k) => k.pending)).length },
    isHr && { id: 'setup', label: 'Set KPIs' },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.id === params.get('tab')) ? params.get('tab') : tabs[0]?.id;

  return (
    <div className="goals">
      <PageHeader
        title="Goals"
        subtitle="Yearly targets, split into review periods. Reviews score results against these targets (and behaviours)."
        actions={
          <select className="field__input goals__year" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year">
            {[thisYear - 1, thisYear, thisYear + 1].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        }
      />
      <Tabs tabs={tabs} active={tab} onChange={(id) => setParams({ tab: id })} />
      {tab === 'mine' && <MyGoals year={year} />}
      {tab === 'team' && <TeamGoals year={year} />}
      {tab === 'setup' && <KpiSetup year={year} />}
    </div>
  );
}
