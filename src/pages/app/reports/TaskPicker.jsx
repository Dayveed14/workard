import { useState } from 'react';
import { Search } from 'lucide-react';
import Badge from '../../../components/Badge.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { formatDate } from '../../../utils/format.js';
import { TASK_STATUS } from './reportFields.js';
import './TaskPicker.css';

// Pick the Workard tasks this report is about: your own tasks, still open or finished in
// the last two weeks. The value is a list of { id, title, status }.
export default function TaskPicker({ value, onChange }) {
  const { data: tasks, loading } = useApi('/api/reports/my-tasks');
  const [q, setQ] = useState('');
  const chosen = Array.isArray(value) ? value : [];
  const isOn = (id) => chosen.some((t) => Number(t.id ?? t) === id);
  const toggle = (t) => onChange(isOn(t.id) ? chosen.filter((x) => Number(x.id ?? x) !== t.id) : [...chosen, { id: t.id, title: t.title, status: t.status }]);
  const shown = (tasks || []).filter((t) => !q || t.title.toLowerCase().includes(q.toLowerCase()));

  if (loading && !tasks) return <p className="muted">Loading your tasks…</p>;
  if (!tasks?.length) return <p className="muted task-picker__none">You have no open or recent tasks in Workard.</p>;
  return (
    <div className="task-picker">
      {tasks.length > 6 && (
        <label className="task-picker__search">
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a task" aria-label="Find a task" />
        </label>
      )}
      <ul>
        {shown.map((t) => (
          <li key={t.id}>
            <label className={isOn(t.id) ? 'is-on' : ''}>
              <input type="checkbox" checked={isOn(t.id)} onChange={() => toggle(t)} />
              <span className="task-picker__title">{t.title}</span>
              <span className="task-picker__meta">
                {t.project_name && <span className="muted">{t.project_name}</span>}
                {t.due_date && <span className="muted">Due {formatDate(t.due_date)}</span>}
                <Badge tone={t.status === 'done' ? 'green' : t.status === 'in_progress' ? 'blue' : 'gray'}>{TASK_STATUS[t.status]}</Badge>
              </span>
            </label>
          </li>
        ))}
        {!shown.length && <li className="muted task-picker__none">No task matches “{q}”.</li>}
      </ul>
      {chosen.length > 0 && <p className="task-picker__count">{chosen.length} task{chosen.length === 1 ? '' : 's'} linked</p>}
    </div>
  );
}
