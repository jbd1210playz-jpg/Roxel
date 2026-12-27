import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowPointer, faBolt, faBoxArchive, faBoxesStacked, faCode, faCube, faCubes, faFileCode, faFileLines, faFolder, faFont, faGlobe, faHashtag, faLightbulb, faQuoteLeft, faServer, faSquare, faSquareCaretRight, faSuitcase, faSun, faToggleOn, faUser, faUserGroup, faVolumeHigh, faWindowMaximize,
} from "@fortawesome/free-solid-svg-icons";
import { CLASSES } from "@/app/_roxel/studio/tree";

const SERVICES = { Workspace: [faGlobe, "#7ee0a3"], Players: [faUserGroup, "#f2b866"], Lighting: [faSun, "#ffe08a"], ReplicatedFirst: [faBoxArchive, "#f2866f"], ReplicatedStorage: [faBoxArchive, "#8ab4f8"], ServerScriptService: [faFileCode, "#8ab4f8"], ServerStorage: [faServer, "#c0c4cc"], StarterGui: [faWindowMaximize, "#8ae0e0"], StarterPack: [faSuitcase, "#f2b866"], StarterPlayer: [faUser, "#8ab4f8"], SoundService: [faVolumeHigh, "#d59cf2"] };
const ICONS = { Part: faCube, SpawnLocation: faSquareCaretRight, Model: faCubes, Folder: faFolder, Script: faFileLines, LocalScript: faCode, ModuleScript: faFileLines, PointLight: faLightbulb, ClickDetector: faArrowPointer, RemoteEvent: faBolt, BindableEvent: faBolt, IntValue: faHashtag, NumberValue: faHashtag, StringValue: faQuoteLeft, BoolValue: faToggleOn, ScreenGui: faWindowMaximize, Frame: faSquare, TextLabel: faFont, TextButton: faFont };

export default function ObjectIcon({ cls, service }) {
  const [icon, color] = service ? SERVICES[cls] : [ICONS[cls] ?? faBoxesStacked, CLASSES[cls].color];
  return <FontAwesomeIcon icon={icon} style={{ color }} className="text-[12px]" />;
}
