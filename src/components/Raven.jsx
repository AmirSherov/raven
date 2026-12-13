// A detailed, layered raven perched on a branch. Glossy blue-violet sheen, shaggy throat
// hackles, heavy bill with nasal bristles, layered wing coverts and primaries, wedge tail.
const FEATHER_ROWS = (() => {
  const out = [];
  // wing coverts: scalloped rows following the wing curve
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 9 - r; c++) {
      const x = 118 + c * 13 + r * 9;
      const y = 118 + c * 7.2 + r * 11;
      out.push(`M${x - 8},${y} q8,${7 + r} 16,0`);
    }
  }
  return out;
})();

const PRIMARIES = Array.from({ length: 8 }, (_, k) => {
  const sx = 170 + k * 7, sy = 168 + k * 6;
  const ex = 262 + k * 3.2, ey = 236 + k * 4.4;
  return `M${sx},${sy} C${sx + 40},${sy + 22} ${ex - 30},${ey - 18} ${ex},${ey}`;
});

// Shaggy, lance-shaped throat feathers (a key raven field mark).
const HACKLES = 'M66,98 C66,106 70,112 72,118 l2,-8 l3,14 l2,-11 l4,16 l2,-12 l5,17 l1,-13 l6,16 l1,-12 l5,13 l2,-11 l4,9 C122,110 122,98 116,90 Z';

const BODY_STROKES = Array.from({ length: 22 }, (_, k) => {
  const x = 96 + (k % 6) * 11 + Math.floor(k / 6) * 6;
  const y = 120 + Math.floor(k / 6) * 16 + (k % 6) * 4;
  return `M${x},${y} q4,5 9,2`;
});

export default function Raven({ className = 'raven-perch', title = 'Raven' }) {
  return (
    <svg className={className} viewBox="0 0 310 300" role="img" aria-label={title}>
      <defs>
        <radialGradient id="rv-body" cx="38%" cy="32%" r="78%">
          <stop offset="0" stopColor="#2a2d38" />
          <stop offset="0.3" stopColor="#15161c" />
          <stop offset="0.7" stopColor="#08080b" />
          <stop offset="1" stopColor="#020203" />
        </radialGradient>
        <linearGradient id="rv-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8796d8" stopOpacity="0.2" />
          <stop offset="0.35" stopColor="#5a4a9a" stopOpacity="0.11" />
          <stop offset="0.6" stopColor="#2a6f78" stopOpacity="0.06" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rv-wing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e2029" />
          <stop offset="0.5" stopColor="#0b0b10" />
          <stop offset="1" stopColor="#050506" />
        </linearGradient>
        <linearGradient id="rv-beak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b3d45" />
          <stop offset="0.45" stopColor="#15161a" />
          <stop offset="1" stopColor="#050505" />
        </linearGradient>
        <linearGradient id="rv-branch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b5333" />
          <stop offset="0.5" stopColor="#3d2c18" />
          <stop offset="1" stopColor="#1c130a" />
        </linearGradient>
        <radialGradient id="rv-eye" cx="40%" cy="40%" r="60%">
          <stop offset="0" stopColor="#3a2a12" />
          <stop offset="0.6" stopColor="#120c05" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <filter id="rv-soft" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.6" />
        </filter>
      </defs>

      {/* branch */}
      <path d="M0,232 C60,224 120,236 180,228 C220,223 260,230 310,224 L310,240 C260,246 220,240 180,246 C120,252 60,242 0,250 Z" fill="url(#rv-branch)" />
      <path d="M20,236 C70,232 130,240 190,234 M210,232 C240,230 270,233 300,230" stroke="#8a6a40" strokeOpacity="0.35" strokeWidth="1" fill="none" />
      <path d="M248,228 C262,214 276,208 292,206" stroke="#3d2c18" strokeWidth="5" strokeLinecap="round" fill="none" />

      {/* tail (wedge-shaped, behind body) */}
      <path d="M226,214 L296,272 C298,276 294,280 289,278 L270,272 L262,276 L252,266 L206,236 Z" fill="#07080b" />
      <path d="M232,222 L290,268 M228,228 L276,270 M222,232 L262,268" stroke="#2a2e40" strokeWidth="1" opacity="0.7" />

      {/* legs & feet */}
      <g stroke="#0b0b0d" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M150,196 L146,228" />
        <path d="M168,198 L170,228" />
      </g>
      <g stroke="#17171a" strokeWidth="3.2" strokeLinecap="round" fill="none">
        <path d="M146,226 l-12,5 M146,226 l-3,8 M146,226 l9,4 M170,226 l-11,6 M170,226 l0,8 M170,226 l11,4" />
      </g>
      <path d="M147,206 l1,0 M147,212 l1,0 M169,208 l1,0 M169,214 l1,0" stroke="#3a3a40" strokeWidth="1.2" />

      {/* body */}
      <path
        d="M72,110 C70,84 88,62 112,66 C134,70 146,92 168,112 C198,138 228,170 244,206 L252,230 C230,226 206,222 180,214 C140,204 108,190 90,166 C78,150 73,130 72,110 Z"
        fill="url(#rv-body)"
      />
      <path
        d="M72,110 C70,84 88,62 112,66 C134,70 146,92 168,112 C198,138 228,170 244,206 L252,230 C230,226 206,222 180,214 C140,204 108,190 90,166 C78,150 73,130 72,110 Z"
        fill="url(#rv-sheen)"
      />
      <g stroke="#4a5170" strokeOpacity="0.28" strokeWidth="0.9" fill="none">
        {BODY_STROKES.map((d, k) => <path key={k} d={d} />)}
      </g>

      {/* wing */}
      <path
        d="M108,110 C140,100 184,126 214,162 C236,188 254,214 272,242 C248,236 224,226 200,214 C168,198 138,180 118,156 C106,141 101,124 108,110 Z"
        fill="url(#rv-wing)"
      />
      <path d="M108,110 C140,100 184,126 214,162 C236,188 254,214 272,242" stroke="#5e6a9c" strokeOpacity="0.35" strokeWidth="1.4" fill="none" />
      <g stroke="#56608c" strokeOpacity="0.32" strokeWidth="1" fill="none">
        {FEATHER_ROWS.map((d, k) => <path key={k} d={d} />)}
      </g>
      <g stroke="#000" strokeOpacity="0.85" strokeWidth="1.6" fill="none">
        {PRIMARIES.map((d, k) => <path key={k} d={d} />)}
      </g>
      <g stroke="#6d78a8" strokeOpacity="0.22" strokeWidth="0.8" fill="none">
        {PRIMARIES.map((d, k) => <path key={k} d={d} transform="translate(1.5,-1.5)" />)}
      </g>

      {/* head group (animates a subtle look-around) */}
      <g className="raven-head">
        {/* neck: blends the head smoothly into the body */}
        <path d="M66,92 C70,110 92,124 120,116 C134,110 140,98 132,84 C124,72 104,70 90,74 Z" fill="url(#rv-body)" />
        {/* throat hackles */}
        <path d={HACKLES} fill="#0c0d12" />
        <path d={HACKLES} fill="url(#rv-sheen)" opacity="0.6" />
        {/* head: flat crown sloping into the bill */}
        <path d="M62,82 C64,66 78,56 96,55 C112,54 124,62 128,76 C131,90 124,104 110,110 C96,115 78,112 68,104 C63,98 61,90 62,82 Z" fill="url(#rv-body)" />
        <path d="M70,66 C80,58 98,54 114,60" stroke="#8a97c8" strokeOpacity="0.22" strokeWidth="2" fill="none" filter="url(#rv-soft)" />
        <g stroke="#3d4258" strokeOpacity="0.35" strokeWidth="0.8" fill="none">
          <path d="M100,64 q5,3 9,1 M106,72 q5,3 10,1 M112,82 q4,3 9,1 M104,92 q5,3 10,0 M96,100 q5,3 9,0" />
        </g>
        {/* upper mandible: massive, deeply arched culmen */}
        <path d="M76,66 C62,62 38,70 12,97 C9,100 11,103 15,101 C34,94 54,91 78,93 Z" fill="url(#rv-beak)" />
        {/* lower mandible */}
        <path d="M78,93 C56,93 36,97 17,101 C34,107 56,109 80,103 Z" fill="#0a0a0b" />
        <path d="M16,101 C36,97 56,94 78,94.5" stroke="#000" strokeWidth="1.2" fill="none" />
        <path d="M72,67 C54,66 34,76 18,93" stroke="#7a7d88" strokeOpacity="0.45" strokeWidth="1" fill="none" />
        {/* nasal bristles covering the base of the bill */}
        <g stroke="#14151c" strokeWidth="1.4" strokeLinecap="round">
          <path d="M80,68 l-18,3 M81,71 l-19,5 M80,75 l-18,5 M79,79 l-16,5 M78,83 l-13,4" />
        </g>
        <g stroke="#3a3e52" strokeOpacity="0.45" strokeWidth="0.6" strokeLinecap="round">
          <path d="M80,69 l-16,3 M80,76 l-16,4" />
        </g>
        {/* eye: small and dark, with a wet highlight */}
        <circle cx="90" cy="78" r="4.2" fill="#140f06" stroke="#6b5a2e" strokeOpacity="0.7" strokeWidth="0.7" />
        <circle cx="90" cy="78" r="3.5" fill="url(#rv-eye)" />
        <circle cx="88.8" cy="76.8" r="1.1" fill="#fff" opacity="0.9" />
        <circle cx="91.3" cy="79.4" r="0.45" fill="#fff" opacity="0.35" />
        <ellipse className="raven-lid" cx="90" cy="78" rx="4.6" ry="4.6" fill="#121318" />
      </g>
    </svg>
  );
}
