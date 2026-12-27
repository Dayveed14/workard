import './FestiveLights.css';

// The bulbs' colours, repeated along the wire
const COLOURS = ['red', 'gold', 'green', 'blue'];
const BULBS = 60; // enough for a wide screen; extra ones are simply cut off

// A string of twinkling lights hanging from the bottom edge of the header
export default function FestiveLights() {
  return (
    <div className="lights" aria-hidden="true">
      <ul className="lights__string">
        {Array.from({ length: BULBS }, (_, i) => (
          <li
            key={i}
            className={`lights__bulb lights__bulb--${COLOURS[i % COLOURS.length]}`}
            // Each bulb twinkles on its own rhythm, so they never blink together
            style={{ animationDelay: `${((i * 37) % 23) / 10}s`, animationDuration: `${1.6 + ((i * 13) % 9) / 10}s` }}
          />
        ))}
      </ul>
    </div>
  );
}
