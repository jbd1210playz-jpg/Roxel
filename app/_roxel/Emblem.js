import {
  faAnchor, faBolt, faCrown, faDragon, faFire, faGamepad, faGem, faGhost, faHammer, faHeart, faLeaf, faMoon, faMountain, faMusic, faPalette, faPaw, faRocket, faSkull, faStar,
} from "@fortawesome/free-solid-svg-icons";
import { GROUP_LOOK } from "../lib/themes";

const ICONS = { crown: faCrown, star: faStar, bolt: faBolt, fire: faFire, dragon: faDragon, gamepad: faGamepad, ghost: faGhost, rocket: faRocket, skull: faSkull, leaf: faLeaf, gem: faGem, paw: faPaw, music: faMusic, anchor: faAnchor, mountain: faMountain, heart: faHeart, hammer: faHammer, moon: faMoon, palette: faPalette };
const SHAPES = {
  shield: "M50 5L90 17V48C90 73 73 89 50 96C27 89 10 73 10 48V17Z", circle: "M50 5A45 45 0 1 1 49.9 5Z", square: "M20 6H80Q94 6 94 20V80Q94 94 80 94H20Q6 94 6 80V20Q6 6 20 6Z",
  hexagon: "M50 4L90 27V73L50 96L10 73V27Z", diamond: "M50 3L97 50L50 97L3 50Z", banner: "M14 5H86V95L50 77L14 95Z",
};

export default function Emblem({ name, look, className = "" }) {
  const { shape, symbol, color, color2 } = { ...GROUP_LOOK, ...look };
  const icon = ICONS[symbol]?.icon, size = shape === "diamond" ? 36 : 44, cy = shape === "banner" ? 42 : 49;
  const scale = icon && size / Math.max(icon[0], icon[1]);
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={`${name} emblem`}>
      <path d={SHAPES[shape]} fill={color} stroke={color2} strokeOpacity=".9" strokeWidth="3.5" strokeLinejoin="round" />
      <path d={SHAPES[shape]} fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="2" transform="translate(50 50) scale(.88) translate(-50 -50)" />
      {icon
        ? <path d={icon[4]} fill={color2} transform={`translate(${50 - (icon[0] * scale) / 2} ${cy - (icon[1] * scale) / 2}) scale(${scale})`} />
        : <text x="50" y={cy + 14} textAnchor="middle" fontSize="42" fontWeight="800" fill={color2}>{([...name.trim()][0] ?? "R").toUpperCase()}</text>}
    </svg>
  );
}
