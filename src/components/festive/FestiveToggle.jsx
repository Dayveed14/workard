import { Snowflake } from 'lucide-react';
import './FestiveToggle.css';

// The small snowflake button in the header: decorations on / off (only shown during the season)
export default function FestiveToggle({ on, onChange }) {
  return (
    <button
      type="button"
      className={`festive-toggle ${on ? 'is-on' : ''}`}
      aria-pressed={on}
      aria-label={on ? 'Turn off holiday decorations' : 'Turn on holiday decorations'}
      title={on ? 'Turn off holiday decorations' : 'Turn on holiday decorations'}
      onClick={() => onChange(!on)}
    >
      <Snowflake size={18} />
    </button>
  );
}
