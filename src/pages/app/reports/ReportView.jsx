import { Link, useParams } from 'react-router-dom';
import { CheckSquare, Paperclip, Pencil } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import BackLink from '../../../components/BackLink.jsx';
import Badge from '../../../components/Badge.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { formatDate, formatDateTime } from '../../../utils/format.js';
import { TASK_STATUS, answerText } from './reportFields.js';
import LinkedText from '../../../components/LinkedText.jsx';
import './ReportView.css';

// One report: the person, the day and their answers
export default function ReportView() {
  const { id } = useParams();
  const { data: r, error } = useApi(`/api/reports/${id}`);
  if (error) return <p className="muted">{error}</p>;
  if (!r) return <div className="page-loader"><span className="page-loader__spinner" /></div>;

  return (
    <div className="report-view">
      <BackLink fallback="/reports?tab=team" label="Reports" />
      <PageHeader
        title={`${r.name} · ${formatDate(r.date)}`}
        subtitle={`${r.form_title}${r.department_name ? ` · ${r.department_name}` : ''}`}
        actions={r.canEdit && (
          <Link className="btn btn--outline" to={`/reports/send/${r.form_id}?date=${r.date}`}><Pencil size={16} /> Edit</Link>
        )}
      />
      <article className="card report-view__card">
        <p className="report-view__meta">
          Sent {formatDateTime(r.submitted_at)}
          {r.is_late && <> <Badge tone="amber">Late</Badge></>}
        </p>
        <dl className="report-view__answers">
          {r.fields.map((f) => {
            const value = r.answers[f.id];
            return (
              <div key={f.id}>
                <dt>{f.label}</dt>
                <dd>
                  {value === undefined ? <span className="muted">No answer</span>
                    : f.type === 'file' ? <a href={value.url} target="_blank" rel="noreferrer"><Paperclip size={14} /> {value.name}</a>
                    : f.type === 'tasks' ? (
                      <ul className="report-view__tasks">
                        {value.map((t) => (
                          <li key={t.id}>
                            <CheckSquare size={15} />
                            <Link to={`/tasks/${t.id}`}>{t.title}</Link>
                            <Badge tone={t.status === 'done' ? 'green' : t.status === 'in_progress' ? 'blue' : 'gray'}>{TASK_STATUS[t.status] || t.status}</Badge>
                          </li>
                        ))}
                      </ul>
                    )
                    : ['short', 'long'].includes(f.type) ? <LinkedText text={value} /> : answerText(f, value)}
                </dd>
              </div>
            );
          })}
        </dl>
      </article>
    </div>
  );
}
