// Roxel's own avatar artwork, drawn in code so every item works on every avatar.
const INK = "#26282c";

const Back = ({ style, color, color2 }) => {
  if (style === "wings") {
    return (
      <g>
        {[1, -1].map((s) => (
          <g key={s} transform={`translate(100 128) scale(${s} 1)`}>
            <path d="M14 0C40-46 78-50 92-34C90-14 84 6 70 16C72 30 58 42 44 38C32 46 18 34 14 20Z" fill={color} />
            <path d="M22 4C44-22 66-28 80-24M24 14C42 2 58 2 70 6M24 24C36 20 44 24 48 30" stroke={color2} strokeWidth="5" strokeLinecap="round" fill="none" />
          </g>
        ))}
      </g>
    );
  }
  if (style === "cape") {
    return (
      <g>
        <path d="M70 108H130L156 214Q128 226 100 216Q72 226 44 214Z" fill={color} />
        <path d="M100 112V216M78 112L66 218M122 112L134 218" stroke={color2} strokeWidth="5" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g>
      <rect x="54" y="106" width="92" height="76" rx="22" fill={color} />
      <rect x="44" y="136" width="20" height="38" rx="9" fill={color2} />
      <rect x="136" y="136" width="20" height="38" rx="9" fill={color2} />
    </g>
  );
};

const Legs = ({ color }) => (
  <g stroke={color} strokeWidth="25" strokeLinecap="round">
    <path d="M85 172L83 220" />
    <path d="M115 172L117 220" />
  </g>
);

const Pants = ({ style, color, color2 }) => {
  const end = style === "shorts" ? 194 : 214;
  return (
    <g>
      <path d="M67 158H133V178H67Z" fill={color} />
      <g stroke={color} strokeWidth="28" strokeLinecap={style === "shorts" ? "butt" : "round"}>
        <path d={`M85 174L84 ${end}`} />
        <path d={`M115 174L116 ${end}`} />
      </g>
      {style === "jeans" && <path d="M72 214H96M104 214H128M100 168V184" stroke={color2} strokeWidth="5" strokeLinecap="round" />}
      {style === "shorts" && <path d="M70 189H98M102 189H130" stroke={color2} strokeWidth="6" />}
      {style === "joggers" && <path d="M75 170L74 214M125 170L126 214" stroke={color2} strokeWidth="5" strokeLinecap="round" />}
      {style === "checks" && <path d="M85 164V222M115 164V222M71 182H98M102 182H129M71 200H98M102 200H129" stroke={color2} strokeWidth="5" />}
    </g>
  );
};

const Arms = ({ color }) => (
  <g stroke={color} strokeWidth="20" strokeLinecap="round">
    <path d="M70 122L49 162" />
    <path d="M130 122L151 162" />
  </g>
);

const Torso = ({ color }) => <rect x="65" y="102" width="70" height="76" rx="22" fill={color} />;

const Shirt = ({ style, color, color2 }) => {
  const long = style === "hoodie" || style === "jacket";
  return (
    <g>
      <g stroke={color} strokeWidth="24" strokeLinecap="round">
        <path d={long ? "M71 121L52 156" : "M71 121L62 137"} />
        <path d={long ? "M129 121L148 156" : "M129 121L138 137"} />
      </g>
      <rect x="63" y="101" width="74" height="74" rx="22" fill={color} />
      {style === "tee" && <path d="M86 103Q100 116 114 103" stroke={color2} strokeWidth="5" fill="none" strokeLinecap="round" />}
      {style === "stripes" && <path d="M64 124H136M63 142H137M64 160H136" stroke={color2} strokeWidth="8" />}
      {style === "hoodie" && (
        <g>
          <path d="M78 104Q100 128 122 104" stroke={color2} strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M80 164L86 146H114L120 164Z" fill={color2} />
          <path d="M94 118V134M106 118V134" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {style === "jacket" && (
        <g>
          <path d="M90 102H110V175H90Z" fill={color2} />
          <path d="M90 102L78 124L90 138M110 102L122 124L110 138" fill={color} stroke={INK} strokeOpacity=".25" strokeWidth="3" />
        </g>
      )}
      {style === "star" && <path d="M100 118L106 132L121 133L109 143L113 158L100 150L87 158L91 143L79 133L94 132Z" fill={color2} />}
    </g>
  );
};

const Head = ({ color }) => (
  <g>
    <circle cx="56" cy="66" r="9" fill={color} />
    <circle cx="144" cy="66" r="9" fill={color} />
    <path d="M100 18C130 18 146 34 146 62C146 90 128 106 100 106C72 106 54 90 54 62C54 34 70 18 100 18Z" fill={color} />
  </g>
);

const Eye = ({ x }) => <ellipse cx={x} cy="66" rx="5.5" ry="8" fill={INK} />;

const Face = ({ style, color, color2 }) => {
  const line = { stroke: color, strokeWidth: 4.5, strokeLinecap: "round", fill: "none" };
  switch (style) {
    case "grin":
      return <g><Eye x={82} /><Eye x={118} /><path d="M82 80H118Q114 97 100 97Q86 97 82 80Z" fill={color} /><path d="M86 82H114V86H86Z" fill={color2} /></g>;
    case "wink":
      return <g><Eye x={82} /><path d="M110 67Q118 60 126 67" {...line} /><path d="M88 83Q102 93 114 81" {...line} /><path d="M104 88Q108 97 113 85Z" fill={color2} /></g>;
    case "shades":
      return <g><path d="M60 56H140V62Q138 78 122 78Q108 78 104 64H96Q92 78 78 78Q62 78 60 62Z" fill={color} /><path d="M70 62L78 70M112 62L120 70" stroke={color2} strokeWidth="4" strokeLinecap="round" /><path d="M90 88Q100 94 110 88" {...line} stroke={INK} /></g>;
    case "sleepy":
      return <g><path d="M74 66Q82 73 90 66M110 66Q118 73 126 66" {...line} /><ellipse cx="100" cy="87" rx="5" ry="4" fill={color} /><path d="M128 40H138L128 52H138" stroke={color2} strokeWidth="3.5" fill="none" strokeLinejoin="round" /></g>;
    case "surprised":
      return <g><Eye x={82} /><Eye x={118} /><path d="M74 48Q82 43 89 48M111 48Q118 43 126 48" {...line} /><ellipse cx="100" cy="88" rx="7" ry="9" fill={color2} /></g>;
    default:
      return <g><Eye x={82} /><Eye x={118} /><path d="M86 82Q100 94 114 82" {...line} /></g>;
  }
};

const Hair = ({ style, color, color2 }) => {
  const cap = "M51 62C49 28 70 11 100 11C130 11 151 28 149 62C142 46 128 40 100 41C72 40 58 46 51 62Z";
  if (style === "spikes") return <g><path d="M49 60L40 38L56 38L52 14L74 22L84 0L100 16L118 0L126 22L148 14L144 38L160 38L151 60C142 44 126 40 100 41C74 40 58 44 49 60Z" fill={color} /><path d="M84 12L88 32M116 12L112 32" stroke={color2} strokeWidth="4" strokeLinecap="round" /></g>;
  if (style === "bob") return <g><path d={cap} fill={color} /><path d="M52 48Q40 78 50 100Q62 100 62 84L60 50ZM148 48Q160 78 150 100Q138 100 138 84L140 50Z" fill={color} /><path d="M72 40Q90 24 124 40" stroke={color2} strokeWidth="4" fill="none" strokeLinecap="round" /></g>;
  if (style === "curls") return <g fill={color}>{[[56, 50], [62, 30], [80, 18], [100, 14], [120, 18], [138, 30], [144, 50], [84, 34], [104, 32], [122, 36]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="15" />)}<path d="M66 28q6-8 12 0M96 16q6-8 12 0M122 30q6-8 12 0" stroke={color2} strokeWidth="4" fill="none" strokeLinecap="round" /></g>;
  return <g><circle cx="100" cy="4" r="16" fill={color} /><path d={cap} fill={color} /><path d="M88 14H112" stroke={color2} strokeWidth="6" strokeLinecap="round" /></g>;
};

const Hat = ({ style, color, color2 }) => {
  switch (style) {
    case "beanie":
      return <g><circle cx="100" cy="2" r="11" fill={color2} /><path d="M52 42C52 16 72 6 100 6C128 6 148 16 148 42Z" fill={color} /><rect x="46" y="34" width="108" height="16" rx="8" fill={color2} /></g>;
    case "crown":
      return <g><path d="M56 40L50 4L74 20L100-6L126 20L150 4L144 40Z" fill={color} /><circle cx="100" cy="24" r="6" fill={color2} /><circle cx="74" cy="29" r="4.5" fill={color2} /><circle cx="126" cy="29" r="4.5" fill={color2} /></g>;
    case "wizard":
      return <g><path d="M62 36Q88 4 112-28Q124-30 130-16L118-10Q130 14 138 36Z" fill={color} /><ellipse cx="100" cy="37" rx="66" ry="11" fill={color} /><path d="M64 32Q100 42 136 32" stroke={color2} strokeWidth="7" fill="none" /></g>;
    case "headphones":
      return <g><path d="M52 66C46 14 72 6 100 6C128 6 154 14 148 66" stroke={color} strokeWidth="9" fill="none" /><rect x="38" y="50" width="20" height="36" rx="10" fill={color2} /><rect x="142" y="50" width="20" height="36" rx="10" fill={color2} /></g>;
    case "antenna":
      return <g><path d="M78 20L70-10M122 20L130-10" stroke={color} strokeWidth="5" strokeLinecap="round" /><circle cx="70" cy="-14" r="8" fill={color2} /><circle cx="130" cy="-14" r="8" fill={color2} /><path d="M60 32Q100 6 140 32" stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" /></g>;
    case "party":
      return <g><path d="M76 28L100-26L124 28Q100 36 76 28Z" fill={color} /><path d="M87 6L117 14M82 18L108 25" stroke={color2} strokeWidth="6" strokeLinecap="round" /><circle cx="100" cy="-26" r="8" fill={color2} /></g>;
    default:
      return <g><path d="M52 42C52 16 72 8 100 8C128 8 148 16 148 42Z" fill={color} /><path d="M96 36H160Q176 38 172 47Q134 42 96 46Z" fill={color2} /><circle cx="100" cy="8" r="5" fill={color2} /></g>;
  }
};

const VIEWS = {
  full: "0 -40 200 280",
  head: "35 -10 130 130",
  hat: "30 -48 140 140",
  hair: "30 -20 140 140",
  face: "45 7 110 110",
  shirt: "30 78 140 116",
  pants: "40 140 120 104",
  back: "0 60 200 175",
};

export default function Avatar({ skin = "#e8b48c", items = [], view = "full", className = "", label = "Avatar" }) {
  const worn = Object.fromEntries(items.map((item) => [item.type, item]));
  // Tall hair would poke through a hat that covers the head, so it flattens under one.
  const hair = worn.hair && worn.hat && !["headphones", "antenna", "crown", "party"].includes(worn.hat.style)
    ? { ...worn.hair, style: worn.hair.style === "bun" || worn.hair.style === "spikes" ? "flat" : worn.hair.style }
    : worn.hair;
  return (
    <svg viewBox={VIEWS[view]} className={className} role="img" aria-label={label}>
      {worn.back && <Back {...worn.back} />}
      <Legs color={skin} />
      <ellipse cx="80" cy="230" rx="17" ry="9" fill="#17181b" />
      <ellipse cx="120" cy="230" rx="17" ry="9" fill="#17181b" />
      {worn.pants && <Pants {...worn.pants} />}
      <Arms color={skin} />
      <Torso color={worn.shirt ? skin : "#7d8590"} />
      {!worn.pants && <path d="M66 156H134V166Q134 180 116 180H84Q66 180 66 166Z" fill="#565d66" />}
      {worn.shirt && <Shirt {...worn.shirt} />}
      <Head color={skin} />
      <Face {...(worn.face || { style: "smile", color: INK })} />
      {hair && (hair.style === "flat"
        ? <path d="M51 62C49 34 70 20 100 20C130 20 151 34 149 62C142 50 128 44 100 45C72 44 58 50 51 62Z" fill={hair.color} />
        : <Hair {...hair} />)}
      {worn.hat && <Hat {...worn.hat} />}
    </svg>
  );
}

// Item artwork on its own, shown on a grey mannequin where that helps.
export function ItemArt({ item, className = "" }) {
  const { type } = item;
  const grey = "#8b9098";
  return (
    <svg viewBox={VIEWS[type]} className={className} role="img" aria-label={item.name}>
      {type === "back" && <Back {...item} />}
      {["shirt", "pants", "back"].includes(type) && (
        <g opacity={type === "back" ? 0.55 : 1}>
          <Legs color={grey} /><Arms color={grey} /><Torso color={grey} />
          {type === "back" && <Head color={grey} />}
        </g>
      )}
      {type === "pants" && <Pants {...item} />}
      {type === "shirt" && <Shirt {...item} />}
      {["hat", "hair", "face"].includes(type) && <g opacity={type === "face" ? 1 : 0.45}><Head color={grey} /></g>}
      {type === "face" && <Face {...item} />}
      {type === "hair" && <Hair {...item} />}
      {type === "hat" && <Hat {...item} />}
    </svg>
  );
}
