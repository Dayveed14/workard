import { X } from 'lucide-react';
import { newYearOf } from './festiveSeason.js';
import './FestiveBanner.css';

// The strip above the header. "Turn off" switches every decoration off (snow, lights, this banner).
export default function FestiveBanner({ onTurnOff }) {
  return (
    <div className="festive-banner" role="note">
      <p>
        <span aria-hidden="true">🎄</span> Merry Christmas &amp; Happy New Year {newYearOf()}!{' '}
        <span className="festive-banner__from">From all of us at Workard.</span>
      </p>
      <button type="button" className="festive-banner__off" onClick={onTurnOff}>
        <span>Turn off decorations</span>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
