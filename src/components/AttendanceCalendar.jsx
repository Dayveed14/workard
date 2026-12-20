import Badge from './Badge.jsx';
import { QUERY_OUTCOME, QUERY_STATUS, REASONS } from './AttendanceQueries.jsx';
import './AttendanceCalendar.css';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// What each kind of day looks like, and its name in the key and tooltips
const KINDS = {
  on_time: 'On time',
  late: 'Late',
  absent: 'Absent',
  on_leave: 'On leave',
  holiday: 'Holiday',
  day_off: 'Day off',
  not_started: 'Before they started',
  future: 'Not yet',
};
const KEY = ['on_time', 'late', 'absent', 'on_leave', 'holiday', 'day_off'];

// "2026-12-03" → a Date at midday (so time zones can't move it to another day)
const toDate = (iso) => new Date(`${iso}T12:00:00`);
const longDate = (iso) => toDate(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// One person's month as a calendar, with the days they were absent listed underneath.
//   days: [{ date: '2026-12-01', status: 'on_time' | 'late' | 'absent' | ..., query? }]
export default function AttendanceCalendar({ days }) {
  if (!days?.length) return null;
  const blanks = (toDate(days[0].date).getDay() || 7) - 1; // Monday-first grid
  const absent = days.filter((d) => d.status === 'absent');
  const shown = new Set(days.map((d) => d.status));

  return (
    <div className="card attcal">
      <div className="attcal__grid" role="grid" aria-label="Attendance this month">
        {WEEKDAYS.map((d) => <div key={d} className="attcal__head">{d}</div>)}
        {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
        {days.map((d) => (
          <div key={d.date} className={`attcal__day attcal__day--${d.status}`} title={`${longDate(d.date)}: ${KINDS[d.status]}`}>
            <span>{Number(d.date.slice(8))}</span>
          </div>
        ))}
      </div>

      <ul className="attcal__key">
        {KEY.filter((k) => shown.has(k)).map((k) => (
          <li key={k}><i className={`attcal__dot attcal__day--${k}`} />{KINDS[k]}</li>
        ))}
      </ul>

      <div className="attcal__absent">
        <h4>{absent.length ? `Absent on ${absent.length} day${absent.length === 1 ? '' : 's'}` : 'No absences this month'}</h4>
        {absent.length > 0 && (
          <ul>
            {absent.map((d) => {
              const [tone, label] = d.query ? QUERY_STATUS[d.query.status] || ['gray', d.query.status] : [];
              return (
                <li key={d.date}>
                  <strong>{longDate(d.date)}</strong>
                  {d.query ? (
                    <>
                      <Badge tone={tone}>{label}</Badge>
                      {d.query.reason && <span className="muted">{REASONS[d.query.reason]}</span>}
                      {d.query.outcome && <span className="muted">{QUERY_OUTCOME[d.query.outcome]}</span>}
                    </>
                  ) : (
                    <span className="muted">No clock-in</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
