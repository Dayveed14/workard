import { Check, X } from 'lucide-react';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';
import { describeSchedule } from './AttendanceSchedule.jsx';
import { useApi } from '../hooks/useApi.js';
import './TeamSchedule.css';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// One day's cell: the hours if they work that day, a dash if not
function DayCell({ schedule, day, changed }) {
  const works = schedule.days.includes(day);
  return (
    <td className={`tsch__day${works ? ' tsch__day--on' : ''}${changed ? ' tsch__day--changed' : ''}`}>
      {works ? <><b>{schedule.start}</b><span>{schedule.end}</span></> : '–'}
    </td>
  );
}

function PersonCell({ p, label }) {
  return (
    <th scope="row" className="tsch__person">
      <div className="tsch__pcell">
        <Avatar name={p.name} src={p.photoUrl} size={28} />
        <span>
          <strong>{p.name}</strong>
          <small>{label || p.jobTitle || p.department || ''}</small>
        </span>
      </div>
    </th>
  );
}

// Approvals → "See team": everyone's schedule next to the change being asked for.
// A line manager sees the people below them; HR and the owner see the whole company.
export default function TeamSchedule({ approval, onClose, onDecide }) {
  const { data, loading, error } = useApi(`/api/attendance/schedule-requests/${approval.entityId}/team`);
  const asker = data?.team.find((p) => p.isRequester);
  const others = data?.team.filter((p) => !p.isRequester) || [];

  // Department headings when the whole company is shown
  const rows = [];
  let lastDepartment;
  for (const p of others) {
    if (data.everyone && p.department !== lastDepartment) {
      rows.push(<tr key={`d-${p.department}`} className="tsch__dept"><td colSpan={8}>{p.department || 'No department'}</td></tr>);
      lastDepartment = p.department;
    }
    rows.push(
      <tr key={p.id}>
        <PersonCell p={p} label={p.currentIsCompany ? 'Company schedule' : 'Own schedule'} />
        {DAYS.map((_, i) => <DayCell key={i} schedule={p.current} day={i + 1} />)}
      </tr>
    );
  }

  const footer = (
    <>
      <button type="button" className="btn btn--ghost" onClick={onClose}>Close</button>
      <button type="button" className="btn btn--outline" onClick={() => onDecide(approval, 'rejected')}><X size={16} /> Decline</button>
      <button type="button" className="btn btn--success" onClick={() => onDecide(approval, 'approved')}><Check size={16} /> Approve</button>
    </>
  );

  return (
    <Modal title="Team schedules" size="lg" onClose={onClose} footer={footer}>
      {loading && <div className="page-loader"><span className="page-loader__spinner" /></div>}
      {error && <p className="tsch__error">{error}</p>}
      {asker && (
        <>
          <p className="tsch__intro">
            <strong>{asker.name}</strong> works <em>{describeSchedule(asker.current)}</em>
            {asker.currentIsCompany && ' (company schedule)'} and is asking for{' '}
            <em>{describeSchedule(asker.requested)}</em>{asker.requestedIsCompany && ' (back to the company schedule)'}.
            <span className="tsch__who">{data.everyone ? 'Showing everyone in the company.' : 'Showing everyone who reports to you.'}</span>
          </p>

          <div className="tsch__scroll">
            <table className="tsch__table">
              <thead>
                <tr><th scope="col">Person</th>{DAYS.map((d) => <th key={d} scope="col">{d}</th>)}</tr>
              </thead>
              <tbody>
                <tr className="tsch__asker">
                  <PersonCell p={asker} label="Now" />
                  {DAYS.map((_, i) => <DayCell key={i} schedule={asker.current} day={i + 1} />)}
                </tr>
                <tr className="tsch__asker tsch__asker--new">
                  <th scope="row" className="tsch__person tsch__person--sub">Asks for</th>
                  {DAYS.map((_, i) => {
                    const now = asker.current.days.includes(i + 1);
                    const after = asker.requested.days.includes(i + 1);
                    const changed = now !== after || (after && (asker.current.start !== asker.requested.start || asker.current.end !== asker.requested.end));
                    return <DayCell key={i} schedule={asker.requested} day={i + 1} changed={changed} />;
                  })}
                </tr>
                {rows}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Working now</th>
                  {data.coverage.map((c) => <td key={c.day}>{c.now}</td>)}
                </tr>
                <tr>
                  <th scope="row">If approved</th>
                  {data.coverage.map((c) => (
                    <td key={c.day} className={c.after < c.now ? (c.after === 0 ? 'tsch__count--none' : 'tsch__count--down') : c.after > c.now ? 'tsch__count--up' : ''}>
                      {c.after}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="tsch__key">Highlighted days change if you approve. Red: fewer people that day.</p>
        </>
      )}
    </Modal>
  );
}
