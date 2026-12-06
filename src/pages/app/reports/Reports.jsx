import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList, Download, FileText, FolderOpen, Pencil, Plus, Search, Trash2, UserX } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import Tabs from '../../../components/Tabs.jsx';
import Badge from '../../../components/Badge.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import ReportFormModal from './ReportFormModal.jsx';
import { api, API_URL, toQuery } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatDate, monthLabel, WEEKDAYS } from '../../../utils/format.js';
import { frequencyLabel } from './reportFields.js';
import './Reports.css';

const thisMonth = () => new Date().toISOString().slice(0, 7);

// ---------- My reports: what's due, and what I've sent ----------
function MyReports() {
  const [month, setMonth] = useState(thisMonth());
  const { data, loading } = useApi(`/api/reports/mine${toQuery({ month })}`);
  if (loading && !data) return <div className="page-loader"><span className="page-loader__spinner" /></div>;
  const todo = data?.due.filter((d) => !d.submitted) || [];
  const doneToday = data?.due.filter((d) => d.submitted) || [];

  return (
    <>
      <section className="card reports__box reports__due">
        <h2>To send</h2>
        {todo.length === 0 && doneToday.length === 0 && <p className="muted">No reports are due from you right now.</p>}
        {todo.length === 0 && doneToday.length > 0 && <p className="muted">All done for today. Thank you!</p>}
        <ul className="reports__due-list">
          {todo.map((d) => (
            <li key={`${d.formId}-${d.date}`}>
              <ClipboardList size={18} />
              <div>
                <strong>{d.title}</strong>
                <span>{d.late ? `${formatDate(d.date)} · missed, still can be sent (late)` : 'Today'}</span>
              </div>
              <Link className={`btn btn--sm ${d.late ? 'btn--outline' : 'btn--primary'}`} to={`/reports/send/${d.formId}?date=${d.date}`}>
                Fill in
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="card reports__box">
        <div className="reports__head">
          <h2>Sent</h2>
          <input type="month" className="field__input reports__month" value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value || thisMonth())} aria-label="Month" />
        </div>
        {data?.submissions.length === 0 ? (
          <EmptyState icon={FileText} title={`Nothing sent in ${monthLabel(month)}`} text="Reports you send show here, by date." />
        ) : (
          <ul className="reports__sent">
            {data?.submissions.map((s) => (
              <li key={s.id}>
                <Link to={`/reports/${s.id}`}>
                  <strong>{formatDate(s.date)}</strong>
                  <span>{s.formTitle}</span>
                  {s.late && <Badge tone="amber">Late</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// ---------- Team reports: Month → Department → Person → Dates ----------
function TeamReports() {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({ month: thisMonth(), formId: '', departmentId: '', q: '' });
  const [words, setWords] = useState('');
  const [open, setOpen] = useState({}); // which people folders are open
  const { data, loading } = useApi(`/api/reports/archive${toQuery(filters)}`);
  const missedDate = params.get('date');
  const { data: missing } = useApi(missedDate ? `/api/reports/missing?date=${missedDate}` : null);
  const toast = useToast();
  const set = (name, value) => setFilters((f) => ({ ...f, [name]: value }));

  // CSV of one form for the month (opens in Excel / Google Sheets)
  const exportCsv = async () => {
    const formId = filters.formId || data?.forms[0]?.id;
    if (!formId) return;
    try {
      const res = await fetch(`${API_URL}/api/reports/export${toQuery({ month: filters.month, formId })}`, { credentials: 'include' });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Could not export');
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')?.[1] || 'reports.csv';
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      {missedDate && missing?.missing.length > 0 && (
        <section className="card reports__box reports__missing">
          <div className="reports__head">
            <h2><UserX size={18} /> Not sent for {formatDate(missedDate)}</h2>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { params.delete('date'); setParams(params); }}>Hide</button>
          </div>
          <ul>
            {missing.missing.map((m) => <li key={`${m.formId}-${m.employeeId}`}><strong>{m.name}</strong> <span className="muted">{m.formTitle}{m.department ? ` · ${m.department}` : ''}</span></li>)}
          </ul>
        </section>
      )}

      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); set('q', words.trim()); }}>
        <input type="month" className="field__input reports__month" value={filters.month} max={thisMonth()} onChange={(e) => set('month', e.target.value || thisMonth())} aria-label="Month" />
        <select className="field__input" value={filters.formId} onChange={(e) => set('formId', e.target.value)} aria-label="Report">
          <option value="">All reports</option>
          {data?.forms.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
        </select>
        <select className="field__input" value={filters.departmentId} onChange={(e) => set('departmentId', e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {data?.departments.filter((d) => d.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <input className="field__input toolbar__search" placeholder="Search names or answers" value={words} onChange={(e) => setWords(e.target.value)} onBlur={() => set('q', words.trim())} aria-label="Search reports" />
        <button type="submit" className="btn btn--outline" aria-label="Search"><Search size={18} /></button>
        {data?.forms.length > 0 && (
          <button type="button" className="btn btn--outline" onClick={exportCsv} title="Download this month as a spreadsheet">
            <Download size={18} /> Export
          </button>
        )}
      </form>

      {loading && !data && <div className="page-loader"><span className="page-loader__spinner" /></div>}
      {data && (
        <div className="reports__folder-title">
          <FolderOpen size={20} />
          <strong>{monthLabel(filters.month)}</strong>
          <span className="muted">{data.total} report{data.total === 1 ? '' : 's'}</span>
        </div>
      )}
      {data?.departments.length === 0 && (
        <div className="card">
          <EmptyState icon={FolderOpen} title="No reports here" text={filters.q ? 'Nothing matches that search.' : 'Reports from you and the people under you will be filed here by month, department and person.'} />
        </div>
      )}
      {data?.departments.map((dept) => (
        <section key={dept.id || 'none'} className="card reports__box reports__dept">
          <h3>{dept.name} <span className="muted">· {dept.people.length} {dept.people.length === 1 ? 'person' : 'people'}</span></h3>
          {dept.people.map((p) => (
            <div key={p.id} className="reports__person">
              <button type="button" className="reports__person-head" onClick={() => setOpen((o) => ({ ...o, [p.id]: !o[p.id] }))} aria-expanded={Boolean(open[p.id])}>
                <FolderOpen size={16} />
                <strong>{p.name}</strong>
                {p.jobTitle && <span className="muted">{p.jobTitle}</span>}
                <span className="reports__counts">
                  <Badge tone="green">{p.reports.length} sent</Badge>
                  {p.missed > 0 && <Badge tone="red">{p.missed} missed</Badge>}
                </span>
              </button>
              {open[p.id] && (
                <ul className="reports__dates">
                  {p.reports.length === 0 && <li className="muted">No reports sent this month.</li>}
                  {p.reports.map((r) => (
                    <li key={r.id}>
                      <Link to={`/reports/${r.id}`}>
                        <span>{formatDate(r.date)}</span>
                        <span className="muted">{r.formTitle}</span>
                        {r.late && <Badge tone="amber">Late</Badge>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

// ---------- Forms (the owner / report managers) ----------
function Forms() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/api/reports/forms');
  const [modal, setModal] = useState(null); // { form } | { form: null }

  const remove = async (f) => {
    if (!window.confirm(`Delete “${f.title}”? If people have already sent it, it is switched off instead and their reports are kept.`)) return;
    try {
      const r = await api(`/api/reports/forms/${f.id}`, { method: 'DELETE' });
      toast.success(r.message || 'Report form deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <div className="toolbar reports__forms-bar">
        <p className="muted">Build the report your staff fill in. Everyone it’s for is told, reminded the next morning if they miss a day, and every report is filed under their name.</p>
        <button type="button" className="btn btn--primary" onClick={() => setModal({ form: null })}><Plus size={18} /> New report form</button>
      </div>
      <div className="card">
        {loading && !data && <div className="page-loader"><span className="page-loader__spinner" /></div>}
        {data?.length === 0 && (
          <EmptyState icon={ClipboardList} title="No report forms yet" text="e.g. a Daily sales report: what you did, customers visited, money collected, any problems." />
        )}
        {data?.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Report</th><th>When</th><th>For</th><th>Sent</th><th /></tr></thead>
              <tbody>
                {data.map((f) => (
                  <tr key={f.id} className={f.is_active ? '' : 'reports__paused'}>
                    <td><strong>{f.title}</strong> <span className="muted">· {f.fields.length} questions</span></td>
                    <td>{frequencyLabel(f, WEEKDAYS)}</td>
                    <td>{f.audience === 'all' ? 'Everyone' : `${f.department_ids.length} department${f.department_ids.length === 1 ? '' : 's'}`}</td>
                    <td>{f.is_active ? f.submissions : <Badge tone="gray">Switched off</Badge>}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="icon-btn" onClick={() => setModal({ form: f })} aria-label="Edit"><Pencil size={16} /></button>
                        <button type="button" className="icon-btn" onClick={() => remove(f)} aria-label="Delete"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {modal && <ReportFormModal form={modal.form} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </>
  );
}

export default function Reports() {
  const { employee, can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = [
    employee && { id: 'mine', label: 'My reports' },
    { id: 'team', label: 'Team reports' },
    can('reports.manage') && { id: 'forms', label: 'Forms' },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.id === params.get('tab')) ? params.get('tab') : tabs[0].id;
  const choose = (id) => setParams({ tab: id });

  return (
    <div className="reports">
      <PageHeader title="Daily reports" subtitle="Each report is filed by month, department and person." />
      <Tabs tabs={tabs} active={tab} onChange={choose} />
      {tab === 'mine' && <MyReports />}
      {tab === 'team' && <TeamReports />}
      {tab === 'forms' && <Forms />}
    </div>
  );
}
