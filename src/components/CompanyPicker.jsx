import { useState } from 'react';
import { AlertCircle, Building2, ChevronRight } from 'lucide-react';
import './CompanyPicker.css';

// Log-in step 3 for people who work for more than one company.
// Shows each company with its role and how many unread notifications are waiting there.
//   onPick(organizationId) → Promise (throw to show an error)
export default function CompanyPicker({ organizations, onPick, onBack }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const pick = async (id) => {
    setBusyId(id);
    setError('');
    try {
      await onPick(id);
    } catch (err) {
      setError(err.message);
      setBusyId(null);
    }
  };

  return (
    <div className="picker">
      {error && (
        <div className="form__alert" role="alert">
          <AlertCircle size={18} /> {error}
        </div>
      )}
      <ul className="picker__list">
        {organizations.map((o) => (
          <li key={o.id}>
            <button type="button" className="picker__item" onClick={() => pick(o.id)} disabled={busyId !== null}>
              <span className="picker__icon"><Building2 size={20} /></span>
              <span className="picker__text">
                <strong>{o.name}</strong>
                <span>{o.role}</span>
              </span>
              {o.unread > 0 && <span className="picker__badge">{o.unread} new</span>}
              {busyId === o.id ? <span className="form__spinner picker__spinner" aria-label="Opening" /> : <ChevronRight size={18} className="picker__chevron" />}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn picker__back" onClick={onBack}>Use a different account</button>
      <p className="picker__hint">You can switch company any time from the bottom of the menu.</p>
    </div>
  );
}
