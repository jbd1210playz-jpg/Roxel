"use client";

// Draws a place's ScreenGuis over the game.
export default function GameGui({ nodes, onPress }) {
  const draw = (n) => {
    const { Position: [xs, xo, ys, yo], Size: [ws, wo, hs, ho], AnchorPoint: [ax, ay], BackgroundColor3: bg, BackgroundTransparency: clear } = n.p;
    if (!n.p.Visible) return null;
    const alpha = Math.round(Math.min(1, Math.max(0, 1 - clear)) * 255).toString(16).padStart(2, "0");
    const style = { position: "absolute", left: `calc(${xs * 100}% + ${xo}px)`, top: `calc(${ys * 100}% + ${yo}px)`, width: `calc(${ws * 100}% + ${wo}px)`, height: `calc(${hs * 100}% + ${ho}px)`, transform: `translate(${-ax * 100}%,${-ay * 100}%)`, backgroundColor: `${bg}${alpha}`, borderRadius: n.p.CornerRadius, color: n.p.TextColor3, fontSize: n.p.TextSize && Math.min(200, Math.max(1, n.p.TextSize)) };
    const inside = <>{n.p.Text !== undefined && <span className="absolute inset-0 flex items-center justify-center text-center font-medium whitespace-pre-wrap overflow-hidden p-1">{n.p.Text}</span>}{n.kids.map(draw)}</>;
    return n.cls === "TextButton" ? <button key={n.id} type="button" style={style} className="pointer-events-auto hover:brightness-110 active:brightness-90" onClick={(e) => { e.currentTarget.blur(); onPress(n.id); }}>{inside}</button> : <div key={n.id} style={style}>{inside}</div>;
  };
  return <div className="absolute inset-0 pointer-events-none overflow-hidden">{nodes.map(draw)}</div>;
}
