// Original cover art for experiences: one scene per genre, coloured by id.
const PALETTES = [
  ["#2a3a6b", "#f2855e", "#ffd27a", "#1b2445"], ["#1c6e7d", "#7fd6c2", "#fff1b8", "#0e3f4a"],
  ["#5b2a6e", "#e86a92", "#ffc2a6", "#331640"], ["#28548f", "#8fc7f2", "#ffffff", "#173461"],
  ["#7a2f2a", "#ef9a4b", "#ffe49a", "#451715"], ["#2f5d3a", "#a9d46a", "#f8f3b0", "#19361f"],
  ["#3a3270", "#8a7bea", "#c9f0ff", "#1f1a42"],
];

function Scene({ genre, light, dark, mid }) {
  switch (genre) {
    case "Obby":
      return <g>{[[8, 118], [42, 98], [76, 76], [108, 52]].map(([x, y], i) => <g key={x}><rect x={x} y={y} width="30" height="12" rx="3" fill={i % 2 ? mid : light} /><rect x={x} y={y + 9} width="30" height="5" rx="2" fill={dark} opacity=".5" /></g>)}<path d="M123 52V24L141 32L123 40" stroke={light} strokeWidth="4" fill={light} strokeLinejoin="round" /></g>;
    case "Survival":
      return <g><path d="M0 112L18 70L34 112ZM22 116L44 62L64 116ZM112 116L130 66L150 116Z" fill={dark} /><path d="M66 126L88 90L110 126Z" fill={mid} /><path d="M82 126L88 106L94 126Z" fill={dark} /><path d="M118 128Q112 116 122 108Q132 118 126 128Z" fill={light} /></g>;
    case "Tycoon":
      return <g>{[[12, 70, 26], [44, 46, 30], [80, 62, 24], [110, 36, 28]].map(([x, y, w]) => <g key={x}><rect x={x} y={y} width={w} height={130 - y} fill={dark} />{[0, 1, 2].map((i) => <rect key={i} x={x + 6} y={y + 9 + i * 16} width={w - 12} height="6" fill={light} opacity={0.9 - i * 0.25} />)}</g>)}</g>;
    case "Racing":
      return <g><path d="M60 76H90L142 150H8Z" fill={dark} /><path d="M75 82V92M75 100V114M75 124V146" stroke={light} strokeWidth="5" /><path d="M84 122Q86 106 100 106H112Q124 106 126 122V134H84Z" fill={mid} /><path d="M92 118L96 111H114L118 118Z" fill={dark} /><circle cx="92" cy="134" r="7" fill="#17181b" /><circle cx="118" cy="134" r="7" fill="#17181b" /></g>;
    case "Battle":
      return <g><path d="M75 34L112 48V82Q110 108 75 122Q40 108 38 82V48Z" fill={dark} /><path d="M75 34V122Q40 108 38 82V48Z" fill={mid} /><path d="M54 98L98 54M96 98L52 54" stroke={light} strokeWidth="8" strokeLinecap="round" /></g>;
    case "Puzzle":
      return <g>{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r === 1 && c === 2 ? null : <rect key={`${r}${c}`} x={33 + c * 29} y={36 + r * 29} width="25" height="25" rx="5" fill={[light, mid, dark][(r + c) % 3]} />)))}</g>;
    case "Simulator":
      return <g><path d="M0 104Q40 84 80 100T150 96V150H0Z" fill={dark} />{[30, 75, 120].map((x, i) => <g key={x}><path d={`M${x} 112V${82 - i * 5}`} stroke={mid} strokeWidth="5" /><circle cx={x} cy={76 - i * 5} r="12" fill={light} /><circle cx={x} cy={76 - i * 5} r="5" fill={mid} /></g>)}</g>;
    default:
      return <g><path d="M24 46H88Q96 46 96 54V80Q96 88 88 88H50L36 102V88H24Q16 88 16 80V54Q16 46 24 46Z" fill={light} /><path d="M70 72H126Q134 72 134 80V104Q134 112 126 112H118V126L104 112H70Q62 112 62 104V80Q62 72 70 72Z" fill={dark} /><circle cx="84" cy="92" r="4" fill={light} /><circle cx="98" cy="92" r="4" fill={light} /><circle cx="112" cy="92" r="4" fill={light} /></g>;
  }
}

export default function ExperienceArt({ experience, className = "", wide = false }) {
  const [sky, mid, light, dark] = PALETTES[experience.id % PALETTES.length];
  return (
    <svg viewBox={wide ? "-58 0 266 150" : "0 0 150 150"} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={experience.name}>
      <rect x="-60" width="270" height="150" fill={sky} />
      <circle cx={30 + (experience.id * 37) % 90} cy="34" r="17" fill={light} opacity=".85" />
      <path d="M-60 104Q-20 78 20 96T90 88T210 92V150H-60Z" fill={mid} opacity=".55" />
      <path d="M-60 130Q0 116 60 128T210 122V150H-60Z" fill={dark} />
      <Scene genre={experience.genre} light={light} mid={mid} dark={dark} />
    </svg>
  );
}
