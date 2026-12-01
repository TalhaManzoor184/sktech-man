import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { PovBanner, HAND_FONT } from "../Captions";
import { blendedPose, type BodyPose } from "../pose";
import { C, Character, CharacterDefs, INK } from "../sketch/SketchMan";
import type { Action, Expression, Prop } from "../../shared/episode";

/**
 * "1% battery": the minimalist stickman scrolls, hits 1%, tears the room apart for the charger,
 * finds it, is too lazy to get up, stretches his arm across the room like rubber, plugs in... power cut.
 * No dialogue. Hook banner on top; 0.8 s cold open of the stretch gag first.
 */
export const BATTERY_SECONDS = 25.8;
export const COLD = 0.8;

const GREY = "#9A9A9A";
const SOFA = "#B9C7D0";
const SOFA_DARK = "#93A6B2";
const S = 0.62; // character scale
const FLOOR = 780;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eo = (x: number) => 1 - Math.pow(1 - x, 3);

/** Camera: zoom z around world point (cx, cy), shown at screen (270, sy). */
const Cam: React.FC<{ z: number; cx: number; cy: number; sy?: number; children: React.ReactNode }> = ({ z, cx, cy, sy = 600, children }) => (
  <g transform={`translate(270 ${sy}) scale(${z.toFixed(3)}) translate(${-cx} ${-cy})`}>{children}</g>
);

/** Hand-drawn "boil": the wobble changes every few frames. */
const Boil: React.FC<{ frame: number }> = ({ frame }) => (
  <filter id="boil" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves={2} seed={Math.floor(frame / 3) % 7} result="n" />
    <feDisplacementMap in="SourceGraphic" in2="n" scale={2.6} xChannelSelector="R" yChannelSelector="G" />
  </filter>
);

const Room: React.FC<{ lampOn?: boolean }> = ({ lampOn = true }) => (
  <g>
    <rect width={540} height={960} fill="#FBFAF6" />
    <path d={`M 0 ${FLOOR - 20} H 540`} stroke={INK} strokeWidth={3} opacity={0.5} />
    <path d={Array.from({ length: 12 }, (_, i) => `M ${i * 50 - 20} ${FLOOR + 140} L ${i * 50 + 30} ${FLOOR - 10}`).join(" ")} stroke={GREY} strokeWidth={1.3} opacity={0.35} />
    {/* picture frame */}
    <rect x={330} y={330} width={110} height={80} rx={3} fill="none" stroke={INK} strokeWidth={3} opacity={0.55} />
    <path d="M 340 400 L 370 365 L 392 388 L 410 372 L 430 400" fill="none" stroke={GREY} strokeWidth={2.5} />
    {/* ceiling lamp */}
    <path d="M 270 0 V 250" stroke={INK} strokeWidth={2.5} opacity={0.6} />
    <path d="M 238 290 Q 270 236 302 290 Z" fill="#FFFFFF" stroke={INK} strokeWidth={3.5} />
    {lampOn && <ellipse cx={270} cy={296} rx={13} ry={8} fill="#FFE27A" stroke={INK} strokeWidth={2.5} />}
  </g>
);

const SofaBack: React.FC<{ x: number }> = ({ x }) => (
  <g strokeLinejoin="round">
    <rect x={x - 150} y={560} width={300} height={110} rx={26} fill={SOFA} stroke={INK} strokeWidth={4.5} />
  </g>
);
const SofaFront: React.FC<{ x: number }> = ({ x }) => (
  <g strokeLinejoin="round">
    <rect x={x - 150} y={655} width={300} height={100} rx={18} fill={SOFA} stroke={INK} strokeWidth={4.5} />
    <path d={`M ${x - 4} 662 V 748`} stroke={SOFA_DARK} strokeWidth={3} />
    <rect x={x - 176} y={600} width={46} height={155} rx={20} fill={SOFA} stroke={INK} strokeWidth={4.5} />
    <rect x={x + 130} y={600} width={46} height={155} rx={20} fill={SOFA} stroke={INK} strokeWidth={4.5} />
    <path d={`M ${x - 140} 755 v 22 M ${x + 140} 755 v 22`} stroke={INK} strokeWidth={6} strokeLinecap="round" />
  </g>
);

const Socket: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g>
    <rect x={x - 20} y={y - 26} width={40} height={52} rx={6} fill="#FFFFFF" stroke={INK} strokeWidth={4} />
    <rect x={x - 7} y={y - 12} width={4} height={10} fill={INK} />
    <rect x={x + 3} y={y - 12} width={4} height={10} fill={INK} />
    <circle cx={x} cy={y + 10} r={3} fill={INK} />
  </g>
);

/** Charger plug, prongs pointing +x. */
const Plug: React.FC = () => (
  <g>
    <rect x={-12} y={-11} width={24} height={22} rx={4} fill="#FFFFFF" stroke={INK} strokeWidth={3.5} />
    <path d="M 12 -5 H 22 M 12 5 H 22" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
  </g>
);

const SmallPhone: React.FC<{ screen?: string; rot?: number }> = ({ screen = "#7FB2E5", rot = 0 }) => (
  <g transform={`rotate(${rot})`}>
    <rect x={-13} y={-22} width={26} height={44} rx={5} fill={INK} />
    <rect x={-10} y={-18} width={20} height={34} rx={2} fill={screen} />
  </g>
);

const Sparkles: React.FC<{ x: number; y: number; t: number; color?: string }> = ({ x, y, t, color = "#F4C542" }) => (
  <g stroke={color} strokeWidth={5} strokeLinecap="round">
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + t * 2;
      const r1 = 30 + 10 * Math.sin(t * 9 + i);
      return <path key={i} d={`M ${x + Math.cos(a) * r1} ${y + Math.sin(a) * r1} l ${Math.cos(a) * 14} ${Math.sin(a) * 14}`} />;
    })}
  </g>
);

type Guy = { x: number; y: number; s?: number; flip?: boolean; expression: Expression; action?: Action; t: number; prop?: Prop; pose?: (p: BodyPose) => BodyPose; blink?: boolean; look?: [number, number]; squash?: number };

const Stick: React.FC<Guy> = ({ x, y, s = S, flip, expression, action = "idle", t, prop = "none", pose, blink, look, squash = 0 }) => {
  let p = blendedPose(action, t);
  if (pose) p = pose(p);
  const sx = (flip ? -s : s) * (1 + squash);
  const sy = s * (1 - squash * 0.5);
  return (
    <g transform={`translate(${(x + p.x * s).toFixed(1)} ${(y + p.y * s).toFixed(1)}) rotate(${p.tilt.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`}>
      <Character id="stick" variant="stick" expression={expression} pose={p} prop={prop} blink={blink ?? (Math.floor(t * 30) % 96 < 4)} look={look ?? [0, 0]} />
    </g>
  );
};

/** Sitting on the sofa: feet tucked behind the sofa front. */
const SEAT_X = 150;
const SIT_Y = 655 + 168 * S;

/** Local arm target for a world point (stick body, not flipped, at x/y with scale S). */
const armTo = (cx: number, cy: number, wx: number, wy: number) => ({ x: (wx - cx) / S + 18, y: (wy - cy) / S - 14 });

/* ---------- shots ---------- */

function shotSofa(t: number) {
  const tap = Math.sin(t * 18) > 0.6;
  return (
    <Cam z={1.55 + 0.03 * t} cx={SEAT_X + 10} cy={560}>
      <Room />
      <SofaBack x={SEAT_X + 40} />
      <Stick x={SEAT_X} y={SIT_Y} expression="happy" t={t} prop="phone" look={[6, 4]} pose={(p) => ({ ...p, armL: { x: 34, y: tap ? -296 : -290, hand: "point" } })} />
      <SofaFront x={SEAT_X + 40} />
      <g transform={`translate(${SEAT_X + 120} 520)`} opacity={0.75}>
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M ${i * 22} ${-((t * 60 + i * 20) % 60)} q 6 -8 0 -16`} fill="none" stroke={C.pink} strokeWidth={4} strokeLinecap="round" />
        ))}
      </g>
    </Cam>
  );
}

function shotBatteryCU(t: number, t0: number) {
  const blink = Math.floor((t - t0) * 4) % 2 === 0;
  const z = 1 + 0.04 * (t - t0);
  return (
    <g transform={`translate(270 560) scale(${z.toFixed(3)}) translate(-270 -560)`}>
      <rect width={540} height={960} fill="#F1EFE9" />
      <path d={Array.from({ length: 22 }, (_, i) => `M ${i * 40 - 200} 960 L ${i * 40 + 200} 160`).join(" ")} stroke={GREY} strokeWidth={2} opacity={0.25} />
      <g transform="translate(270 590) rotate(-6)">
        <rect x={-130} y={-250} width={260} height={480} rx={36} fill="#FFFFFF" stroke={INK} strokeWidth={7} />
        <rect x={-110} y={-210} width={220} height={390} rx={10} fill="#EDEDED" stroke={INK} strokeWidth={4} />
        <circle cx={0} cy={205} r={14} fill="none" stroke={INK} strokeWidth={4} />
        {/* battery */}
        <rect x={-52} y={-120} width={104} height={190} rx={14} fill="#FFFFFF" stroke={INK} strokeWidth={6} />
        <rect x={-20} y={-136} width={40} height={16} rx={4} fill={INK} />
        {blink && <rect x={-40} y={46} width={80} height={14} rx={3} fill="#E5322D" />}
        <text x={0} y={128} textAnchor="middle" fontFamily={HAND_FONT} fontSize={58} fill="#E5322D">
          1%
        </text>
      </g>
    </g>
  );
}

function shotFaceECU(t: number, t0: number) {
  const k = seg(t, t0, t0 + 0.4);
  const shake = t - t0 > 0.45 ? Math.sin(t * 90) * Math.max(0, 6 - (t - t0 - 0.45) * 8) : 0;
  const expression: Expression = t - t0 < 0.45 ? "happy" : "surprised";
  return (
    <g transform={`translate(${shake} 0)`}>
      <Room />
      <g transform={`translate(270 ${600 + 30 * (1 - k)}) scale(${(2.5 + 0.2 * k).toFixed(3)}) translate(${-SEAT_X} ${-(SIT_Y - 430 * S)})`}>
        <SofaBack x={SEAT_X + 40} />
        <Stick x={SEAT_X} y={SIT_Y} expression={expression} t={t} prop="phone" blink={false} />
        <SofaFront x={SEAT_X + 40} />
      </g>
      {t - t0 > 1.0 && (
        <g>
          {[-1, 1].map((sd) => (
            <path key={sd} d={`M ${270 + sd * 150} 470 q ${sd * 10} 26 0 40`} fill="#7FB2E5" stroke={INK} strokeWidth={3} opacity={0.9} />
          ))}
        </g>
      )}
    </g>
  );
}

function shotSearch(t: number) {
  // three quick search spots, each with stuff flying out
  if (t < 8.4) {
    const tt = t - 6.8;
    const cushions = [0, 1, 2].map((i) => {
      const k = seg(tt, 0.2 + i * 0.35, 0.9 + i * 0.35);
      return { x: 120 + i * 90 + k * (i - 1) * 160, y: 650 - Math.sin(k * Math.PI) * 340 - k * 40, r: k * 400 * (i % 2 ? 1 : -1), show: tt > 0.2 + i * 0.35 };
    });
    return (
      <Cam z={1.3} cx={270} cy={600}>
        <Room />
        <SofaBack x={270} />
        <SofaFront x={270} />
        <Stick x={270} y={FLOOR + 20} expression="overloaded" action="panic" t={t} />
        {cushions.map(
          (c, i) =>
            c.show && (
              <g key={i} transform={`translate(${c.x} ${c.y}) rotate(${c.r})`}>
                <rect x={-44} y={-22} width={88} height={44} rx={16} fill={SOFA_DARK} stroke={INK} strokeWidth={4} />
              </g>
            ),
        )}
      </Cam>
    );
  }
  if (t < 10.0) {
    const tt = t - 8.4;
    const items = ["sock", "paper", "spoon", "sock", "paper"].map((kind, i) => {
      const k = seg(tt, 0.1 + i * 0.22, 0.8 + i * 0.22);
      return { kind, x: 380 - k * (120 + i * 50), y: 600 - Math.sin(k * Math.PI) * 300, r: k * 540, show: tt > 0.1 + i * 0.22 };
    });
    return (
      <Cam z={1.3} cx={330} cy={620}>
        <Room />
        {/* dresser with an open drawer */}
        <rect x={330} y={560} width={180} height={220} rx={8} fill="#E8D8C0" stroke={INK} strokeWidth={4.5} />
        <rect x={300} y={600} width={150} height={60} rx={6} fill="#D9C4A4" stroke={INK} strokeWidth={4.5} />
        <path d="M 345 700 H 495 M 345 740 H 495" stroke={INK} strokeWidth={3} opacity={0.5} />
        <Stick x={210} y={FLOOR + 20} expression="angry" t={t} pose={(p) => ({ ...p, x: Math.sin(t * 40) * 4, armL: { x: 20, y: -300 + Math.sin(t * 30) * 30, hand: "open" }, armR: { x: 120, y: -300 + Math.cos(t * 30) * 30, hand: "open" } })} />
        {items.map(
          (it, i) =>
            it.show && (
              <g key={i} transform={`translate(${it.x} ${it.y}) rotate(${it.r})`}>
                {it.kind === "sock" ? (
                  <path d="M -8 -20 V 6 Q -8 16 6 16 H 16 V 6 H 4 V -20 Z" fill="#FFFFFF" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
                ) : it.kind === "paper" ? (
                  <rect x={-16} y={-20} width={32} height={40} fill="#FFFFFF" stroke={INK} strokeWidth={3} />
                ) : (
                  <path d="M 0 -22 V 10 M -6 14 a 6 8 0 1 0 12 0 a 6 8 0 1 0 -12 0" fill="none" stroke={INK} strokeWidth={3.5} />
                )}
              </g>
            ),
        )}
      </Cam>
    );
  }
  // run across, skid, look down: the charger is on the floor
  const tt = t - 10.0;
  const runK = seg(tt, 0, 0.9);
  const x = -60 + eo(runK) * 340;
  const found = tt > 0.95;
  return (
    <Cam z={1.3} cx={290} cy={620}>
      <Room />
      {!found &&
        [0, 1, 2].map((i) => (
          <path key={i} d={`M ${x - 70 - i * 18} ${640 + i * 40} h -60`} stroke={INK} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
        ))}
      <Stick
        x={x}
        y={FLOOR + 20}
        expression={found ? "surprised" : "furious"}
        action={found ? "idle" : "run"}
        t={t}
        look={found ? [6, 10] : [0, 0]}
        pose={(p) => (found ? { ...p, headTilt: 14 } : p)}
      />
      <g transform={`translate(380 ${FLOOR + 6})`}>
        <Plug />
        <path d="M -12 0 C -40 10 -60 -6 -90 8" fill="none" stroke={INK} strokeWidth={3.5} />
      </g>
      {found && <Sparkles x={380} y={FLOOR} t={t} />}
    </Cam>
  );
}

function shotFound(t: number) {
  // holds the charger up like a trophy
  const tt = t - 11.8;
  const raise = eo(seg(tt, 0, 0.3));
  return (
    <g transform={`translate(270 600) scale(${(1.35 + 0.05 * tt).toFixed(3)}) translate(-270 -600)`}>
      <Room />
      <Stick x={270} y={FLOOR + 20} expression="laughing" t={t} pose={(p) => ({ ...p, armR: { x: 60, y: -300 - 190 * raise, hand: "fist" }, armL: { x: 70, y: -360, hand: "open" } })} />
      <g transform={`translate(${270 + S * 60} ${FLOOR + 20 + S * (-300 - 190 * raise) - 30})`}>
        <Plug />
        <path d="M -6 10 C -20 60 10 90 -10 140" fill="none" stroke={INK} strokeWidth={3.5} />
      </g>
      <Sparkles x={270 + S * 60} y={FLOOR + 20 + S * (-490) - 40} t={t} />
    </g>
  );
}

const SOCKET = { x: 495, y: 708 };

function shotTooFar(t: number) {
  // back on the sofa, phone in one hand, charger in the other... the socket is across the room
  const tt = t - 13.3;
  const pan = eo(seg(tt, 0, 0.8));
  const z = 1.5 - 0.5 * pan;
  const look: [number, number] = tt > 0.9 ? [8, 2] : [0, 0];
  const expression: Expression = tt < 1.4 ? "happy" : tt < 2.4 ? "thinking" : "exhausted";
  const hand = { x: 230, y: 600 };
  return (
    <g transform={`translate(${270 - (1 - pan) * 120} 640) scale(${z.toFixed(3)}) translate(-270 -640)`}>
      <Room />
      <Socket x={SOCKET.x} y={SOCKET.y} />
      <SofaBack x={SEAT_X} />
      <Stick x={SEAT_X - 30} y={SIT_Y} expression={expression} t={t} look={look} pose={(p) => ({ ...p, armR: { ...armTo(SEAT_X - 30, SIT_Y, hand.x, hand.y), hand: "fist" }, armL: { x: 60, y: -240, hand: "fist" } })} />
      <SofaFront x={SEAT_X} />
      <g transform={`translate(${hand.x + 14} ${hand.y})`}>
        <Plug />
      </g>
      <path d={`M ${hand.x} ${hand.y + 8} C ${hand.x - 20} 700 ${SEAT_X - 120} 700 ${SEAT_X - 110} 640`} fill="none" stroke="#7A7A7A" strokeWidth={3} />
      <g transform={`translate(${SEAT_X - 110} 628)`}>
        <SmallPhone screen="#E5322D" rot={-70} />
      </g>
      {tt > 1.4 && (
        <path d={`M ${hand.x + 40} ${hand.y} Q ${(hand.x + SOCKET.x) / 2} ${hand.y - 60} ${SOCKET.x - 30} ${SOCKET.y - 20}`} fill="none" stroke={INK} strokeWidth={3} strokeDasharray="10 10" opacity={0.5} />
      )}
    </g>
  );
}

/** Rubber-arm stretch from the sofa to the socket. k = 0..1 reach. */
function stretchScene(t: number, k: number, zoom = 1) {
  const cx = SEAT_X - 30;
  const start = { x: 230, y: 600 };
  const wob = Math.sin(t * 16) * 14 * (1 - k);
  const hx = start.x + (SOCKET.x - 26 - start.x) * k;
  const hy = start.y + (SOCKET.y - start.y) * k + wob;
  const squash = 0.06 * Math.sin(t * 12) * (k < 1 ? 1 : 0);
  return (
    <g transform={`translate(270 640) scale(${zoom.toFixed(3)}) translate(${(-270 - (zoom - 1) * 120).toFixed(1)} -620)`}>
      <Room />
      <Socket x={SOCKET.x} y={SOCKET.y} />
      <SofaBack x={SEAT_X} />
      <Stick
        x={cx}
        y={SIT_Y}
        expression={k < 0.98 ? "furious" : "laughing"}
        t={t}
        squash={squash}
        look={[10, 0]}
        pose={(p) => ({ ...p, tilt: 6 * k, headTilt: 10 * k, armR: { ...armTo(cx, SIT_Y, hx, hy), hand: "fist", stretch: k > 0.05 }, armL: { x: 40, y: -250, hand: "fist" } })}
      />
      <SofaFront x={SEAT_X} />
      <g transform={`translate(${hx + 14} ${hy})`}>
        <Plug />
      </g>
      <path d={`M ${hx} ${hy + 8} C ${hx - 40} 760 ${SEAT_X - 140} 740 ${SEAT_X - 110} 640`} fill="none" stroke="#7A7A7A" strokeWidth={3} />
      <g transform={`translate(${SEAT_X - 110} 628)`}>
        <SmallPhone screen="#E5322D" rot={-70} />
      </g>
      {k < 0.98 && k > 0.05 && (
        <g stroke={INK} strokeWidth={3.5} strokeLinecap="round" opacity={0.6}>
          <path d={`M ${hx - 30} ${hy - 26} l -24 -8 M ${hx - 30} ${hy + 26} l -24 8`} />
        </g>
      )}
    </g>
  );
}

function shotStretch(t: number) {
  const k = eo(seg(t, 17.1, 20.8));
  // overshoot wobble near the end
  const kk = t > 20.8 ? 1 : k * (1 + 0.04 * Math.sin(t * 20) * seg(t, 19.5, 20.8));
  return stretchScene(t, Math.min(1, kk));
}

function shotClick(t: number) {
  const tt = t - 21.8;
  const push = eo(seg(tt, 0, 0.12));
  return (
    <g>
      <rect width={540} height={960} fill="#FBFAF6" />
      <g transform="translate(270 560) scale(4) translate(-270 -560)">
        <Socket x={270} y={560} />
        <g transform={`translate(${210 + push * 30} 552)`}>
          <Plug />
        </g>
        <path d={`M ${198 + push * 30} 552 C 170 560 150 600 120 620`} fill="none" stroke={INK} strokeWidth={3} />
      </g>
      {tt > 0.12 && <Sparkles x={270} y={540} t={t} color="#F4C542" />}
    </g>
  );
}

function shotCelebrate(t: number) {
  const tt = t - 22.4;
  return (
    <Cam z={1.3} cx={215} cy={600}>
      <Room />
      <Socket x={SOCKET.x} y={SOCKET.y} />
      <SofaBack x={SEAT_X} />
      <Stick
        x={SEAT_X - 30}
        y={SIT_Y - Math.abs(Math.sin(tt * 9)) * 26}
        expression="laughing"
        t={t}
        pose={(p) => ({ ...p, armL: { x: 70, y: -480, hand: "open" }, armR: { x: 70, y: -480, hand: "open" }, headTilt: Math.sin(tt * 9) * 6 })}
      />
      <SofaFront x={SEAT_X} />
      <g transform={`translate(${SEAT_X - 110} 628)`}>
        <SmallPhone screen="#7BD88F" rot={-70} />
      </g>
      <path d={`M ${SEAT_X - 110} 640 C ${SEAT_X - 140} 740 ${SOCKET.x - 120} 770 ${SOCKET.x - 22} ${SOCKET.y}`} fill="none" stroke="#7A7A7A" strokeWidth={3} />
      <g transform={`translate(${SOCKET.x - 34} ${SOCKET.y})`}>
        <Plug />
      </g>
      <Sparkles x={SEAT_X - 30} y={420} t={t} />
      <path d={`M ${SEAT_X - 118} 600 l 10 -18 l -6 0 l 10 -18`} fill="none" stroke="#2E9E4F" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </Cam>
  );
}

function shotBlackout(t: number) {
  const tt = t - 23.6;
  const blink = (tt > 1.0 && tt < 1.12) || (tt > 1.55 && tt < 1.67);
  const flicker = tt < 0.18 && Math.floor(tt * 40) % 2 === 0;
  if (flicker) return shotCelebrate(t);
  // head position from the celebrate shot, frozen
  const ex = 270 + (SEAT_X - 30 - 215) * 1.3;
  const ey = 600 + (SIT_Y - 444 * S - 600) * 1.3;
  return (
    <g>
      <rect width={540} height={960} fill="#0B0B0D" />
      {[-1, 1].map((sd) =>
        blink ? (
          <path key={sd} d={`M ${ex + sd * 20 - 10} ${ey} H ${ex + sd * 20 + 10}`} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
        ) : (
          <ellipse key={sd} cx={ex + sd * 20} cy={ey} rx={6} ry={9} fill="#FFFFFF" />
        ),
      )}
    </g>
  );
}

export const BatteryStory: React.FC<{ pov: string; watermark?: string }> = ({ pov, watermark = "@sketchman" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const real = frame / fps;
  const cold = real < COLD;
  // story time: the cold open shows the stretch gag (t ~ 20.2), then the story runs from 0.
  const t = cold ? 20.2 + real * 0.3 : real - COLD;
  const T = t + COLD; // timeline in the storyboard's own seconds offset (scenes below use absolute story secs)
  const st = cold ? t : T;

  let body: React.ReactNode;
  if (cold) body = stretchScene(st, 0.9 + real * 0.1, interpolate(real, [0, 0.15], [1.22, 1.12], { extrapolateRight: "clamp" }));
  else if (st < 3.8) body = shotSofa(st);
  else if (st < 5.0) body = shotBatteryCU(st, 3.8);
  else if (st < 6.8) body = shotFaceECU(st, 5.0);
  else if (st < 11.8) body = shotSearch(st);
  else if (st < 13.3) body = shotFound(st);
  else if (st < 17.1) body = shotTooFar(st);
  else if (st < 21.8) body = shotStretch(st);
  else if (st < 22.4) body = shotClick(st);
  else if (st < 23.6) body = shotCelebrate(st);
  else body = shotBlackout(st);

  const sinceCut = real - COLD;
  const dark = !cold && st >= 23.6;
  return (
    <AbsoluteFill style={{ backgroundColor: "#FBFAF6" }}>
      <svg viewBox="0 0 540 960" width="100%" height="100%">
        <defs>
          <Boil frame={frame} />
        </defs>
        <CharacterDefs id="stick" variant="stick" />
        <g filter="url(#boil)">{body}</g>
        {!dark && <PovBanner text={pov} frame={frame} big={cold} />}
        {!cold && sinceCut < 5 / 30 && <rect width={540} height={960} fill="#FFFFFF" opacity={1 - sinceCut * 6} />}
        {!cold && sinceCut >= 0 && sinceCut < 1 && (
          <g transform="translate(270 860) rotate(-2)" opacity={interpolate(sinceCut, [0, 0.1, 0.8, 1], [0, 1, 1, 0])}>
            <rect x={-150} y={-26} width={300} height={46} rx={10} fill={INK} />
            <text x={0} y={7} textAnchor="middle" fontFamily={HAND_FONT} fontSize={28} fill="#FFFFFF">
              ⏪ 20 seconds earlier...
            </text>
          </g>
        )}
        {watermark && !dark && (
          <text x={516} y={950} textAnchor="end" fontFamily={HAND_FONT} fontSize={18} fill={INK} opacity={0.4}>
            {watermark}
          </text>
        )}
      </svg>
    </AbsoluteFill>
  );
};
