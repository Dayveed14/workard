import { PartyPopper, CalendarHeart } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import './HolidayCard.css';

// Dashboard: "Today is a public holiday" and the next holidays (within 60 days).
// Shows nothing when there are none.
export default function HolidayCard() {
  const { data } = useApi('/api/organization/holidays/upcoming');
  if (!data || (!data.today && !data.upcoming.length)) return null;
  const soon = data.upcoming.slice(0, 3);

  return (
    <section className="holiday-card" aria-label="Holidays">
      {data.today && (
        <div className="holiday-card__today">
          <PartyPopper size={20} />
          <div>
            <strong>Today is a holiday: {data.today.name}</strong>
            <span>{data.today.days > 1 ? `${data.today.when}. No need to clock in.` : 'No need to clock in. Enjoy the day!'}</span>
          </div>
        </div>
      )}
      {soon.length > 0 && (
        <ul className="holiday-card__list">
          {soon.map((h) => (
            <li key={h.id}>
              <CalendarHeart size={16} />
              <strong>{h.name}</strong>
              <span>{h.when}{h.days > 1 ? ` · ${h.days} days` : ''}</span>
              <span className="holiday-card__in">{h.inDays === 1 ? 'tomorrow' : `in ${h.inDays} days`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
