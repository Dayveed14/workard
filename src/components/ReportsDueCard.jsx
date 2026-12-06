import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import './ReportsDueCard.css';

// Dashboard: reports still to send today (and missed days that can still be sent).
// Shows nothing when there's nothing to send.
export default function ReportsDueCard() {
  const { data } = useApi('/api/reports/mine');
  const todo = data?.due.filter((d) => !d.submitted) || [];
  if (!todo.length) return null;
  const today = todo.filter((d) => !d.late);
  const late = todo.length - today.length;

  return (
    <section className="reports-due" aria-label="Reports to send">
      <ClipboardList size={20} />
      <div>
        <strong>{today.length ? `Send your ${today.map((d) => d.title).join(', ')} for today` : `You missed ${late} report${late === 1 ? '' : 's'}`}</strong>
        {today.length > 0 && late > 0 && <span>and {late} missed day{late === 1 ? '' : 's'} (can still be sent, marked late)</span>}
        {!today.length && <span>You can still send {late === 1 ? 'it' : 'them'} from Reports (marked late).</span>}
      </div>
      <Link className="btn btn--primary btn--sm" to={today.length === 1 && !late ? `/reports/send/${today[0].formId}` : '/reports'}>
        {today.length === 1 && !late ? 'Fill in' : 'Open'}
      </Link>
    </section>
  );
}
