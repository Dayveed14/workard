import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Search } from 'lucide-react';
import PageHeader from '../../../components/PageHeader.jsx';
import Avatar from '../../../components/Avatar.jsx';
import { useApi } from '../../../hooks/useApi.js';
import './Organogram.css';

// Who reports to whom. Each person has one line manager ("Reports to", else their team
// supervisor, else their head of department, else the owner). The owner / CEO is at the top.

function Person({ p, highlight }) {
  return (
    <Link to={`/employees/${p.id}`} className={`org__card ${p.isOwner ? 'org__card--top' : ''} ${highlight ? 'org__card--hit' : ''}`}>
      <Avatar name={p.name} src={p.photoUrl} size={40} />
      <span className="org__who">
        <strong>{p.name}</strong>
        <span>{p.jobTitle || '—'}</span>
        {p.department && <em>{p.department}</em>}
      </span>
    </Link>
  );
}

function Branch({ p, childrenOf, query, depth }) {
  const kids = childrenOf.get(p.id) || [];
  const hit = query && p.name.toLowerCase().includes(query);
  return (
    <li>
      <Person p={p} highlight={hit} />
      {kids.length > 0 && depth < 30 && (
        <ul>
          {kids.map((k) => <Branch key={k.id} p={k} childrenOf={childrenOf} query={query} depth={depth + 1} />)}
        </ul>
      )}
    </li>
  );
}

export default function Organogram() {
  const { data, loading } = useApi('/api/employees/chart');
  const [query, setQuery] = useState('');

  const { tops, childrenOf } = useMemo(() => {
    const map = new Map();
    const people = data?.people || [];
    const ids = new Set(people.map((p) => p.id));
    for (const p of people) {
      if (p.managerId && ids.has(p.managerId)) map.set(p.managerId, [...(map.get(p.managerId) || []), p]);
    }
    return { tops: people.filter((p) => !p.managerId || !ids.has(p.managerId)), childrenOf: map };
  }, [data]);

  return (
    <div className="org">
      <PageHeader title="Organogram" subtitle="Who reports to whom. A person’s line manager approves their leave, schedule changes and reviews, and endorses their loans." />

      {data?.needsFixing?.length > 0 && (
        <section className="card org__fix">
          <header className="card__header"><h2><AlertTriangle size={18} /> Needs fixing</h2></header>
          <p className="org__fix-text">Everyone needs a department. Open each person and choose one.</p>
          <ul>
            {data.needsFixing.map((p) => (
              <li key={p.id}>
                <Link to={`/employees/${p.id}/edit`}><strong>{p.name}</strong></Link>
                <span>{p.problems.join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="toolbar">
        <label className="org__search">
          <Search size={16} />
          <input className="field__input" placeholder="Find someone" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>

      <section className="card org__chart">
        {loading && <div className="page-loader"><span className="page-loader__spinner" /></div>}
        {data && (
          <ul className="org__tree">
            {tops.map((p) => <Branch key={p.id} p={p} childrenOf={childrenOf} query={query.trim().toLowerCase()} depth={0} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
