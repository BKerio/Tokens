import { clamp, CPS, easeInOut, easeOut, lerp, prog, rise, typedCount } from './timing';

/**
 * The film's payoff: a customer walks through a half-dark house to the meter,
 * keys the token into the CIU (customer interface unit) and the lights come up.
 *
 * The room is painted in its lit colours; a night layer with soft holes around
 * the candle, phone and CIU sits on top and lifts when the power returns.
 */

const W = 308;
const H = 682;
const FLOOR = 545;

// Beats (seconds into the scene)
const WALK = 2.2;
const ZOOM_IN = 2.45;
const TYPE_AT = 3.25;
const ENTER_AT = 5.8;
const ACCEPTED_AT = 6.0;
const ZOOM_OUT = 6.75;
const LIGHTS_AT = 7.15;
export const HOUSE_DURATION = 10;

/** The room is bright enough that the phone's status bar must turn black. */
export const houseIsDark = (lt: number) => lt < LIGHTS_AT + 0.3;

// ── The CIU keypad ────────────────────────────────────────────────────────────
const CIU = { x: 234, y: 342, w: 48, h: 76 };
const KEY_W = 11.4;
const KEY_H = 9;
const CIU_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
const keyPos = (k: string) => {
  const i = CIU_KEYS.indexOf(k);
  return { x: CIU.x + 5 + (i % 3) * (KEY_W + 1.9), y: CIU.y + 28 + Math.floor(i / 3) * (KEY_H + 1.8) };
};

type Pt = { x: number; y: number };

/** Two-bone limb: where the elbow goes so the hand reaches its target. */
function elbow(a: Pt, b: Pt, l1: number, l2: number): Pt {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.1);
  const k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ang = Math.atan2(dy, dx) + k; // bends down and back
  return { x: a.x + Math.cos(ang) * l1, y: a.y + Math.sin(ang) * l1 };
}

function Arm({ from, to, sleeve, skin, opacity = 1 }: { from: Pt; to: Pt; sleeve: string; skin: string; opacity?: number }) {
  const e = elbow(from, to, 28, 28);
  return (
    <g opacity={opacity} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${e.x} ${e.y}L${to.x} ${to.y}`} stroke={skin} strokeWidth="7" />
      <path d={`M${from.x} ${from.y}L${e.x} ${e.y}L${lerp(e.x, to.x, 0.55)} ${lerp(e.y, to.y, 0.55)}`} stroke={sleeve} strokeWidth="10.5" />
      <circle cx={to.x} cy={to.y} r="4.4" fill={skin} />
    </g>
  );
}

const SKIN = '#8A5638';
const SKIN_FAR = '#74462C';

/** Side-on walker. Foot travel is tied to distance covered, so the feet don't slide. */
function Person({ lt, handOpacity }: { lt: number; handOpacity: number }) {
  const walk = prog(lt, 0, WALK);
  const x = lerp(-34, 198, 1 - Math.pow(1 - walk, 1.5));
  const amp = 0.42 * (1 - easeInOut(prog(lt, WALK - 0.5, 0.5)));
  const phase = ((x + 34) / 80) * Math.PI;

  const leg = (ph: number) => {
    const thigh = Math.sin(ph) * amp;
    const shin = thigh - Math.max(0, Math.cos(ph)) * amp * 1.9; // knee folds as the leg swings forward
    const knee = { x: Math.sin(thigh) * 50, y: Math.cos(thigh) * 50 };
    return { knee, foot: { x: knee.x + Math.sin(shin) * 46, y: knee.y + Math.cos(shin) * 46 }, shin };
  };
  const near = leg(phase);
  const far = leg(phase + Math.PI);
  const hip: Pt = { x, y: FLOOR - 5 - Math.max(near.foot.y, far.foot.y) };
  const shoulder: Pt = { x: x + 3, y: hip.y - 54 };

  // Free hand: swings, reaches for the keypad, then drops once the power is back.
  const reach = easeInOut(prog(lt, WALK - 0.15, 0.45)) * (1 - easeInOut(prog(lt, LIGHTS_AT + 0.15, 0.6)));
  const swing: Pt = { x: shoulder.x + 4 - Math.sin(phase) * amp * 48, y: shoulder.y + 52 };
  const hand: Pt = { x: lerp(swing.x, CIU.x + 10, reach), y: lerp(swing.y, CIU.y + 52, reach) };
  const phone: Pt = { x: x + 18, y: shoulder.y + 26 };
  // Looks down at the phone, across to the keypad, then up at the light.
  const look = 9 * (1 - prog(lt, WALK - 0.2, 0.4)) - 12 * easeInOut(prog(lt, LIGHTS_AT + 0.2, 0.5));

  const drawLeg = (l: typeof near, color: string, shoe: string) => (
    <g transform={`translate(${hip.x} ${hip.y})`}>
      <path d={`M0 0L${l.knee.x} ${l.knee.y}L${l.foot.x} ${l.foot.y}`} fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-6 -4h9q9 1 11 9h-20z" fill={shoe} transform={`translate(${l.foot.x} ${l.foot.y}) rotate(${(-l.shin * 180) / Math.PI})`} />
    </g>
  );

  return (
    <g>
      <ellipse cx={x + 2} cy={FLOOR + 2} rx="30" ry="4" fill="#000" opacity=".22" />
      <Arm from={shoulder} to={phone} sleeve="#1857B8" skin={SKIN_FAR} />
      <rect x={phone.x - 1} y={phone.y - 13} width="4" height="17" rx="1.4" fill="#15171C" transform={`rotate(14 ${phone.x} ${phone.y})`} />
      {drawLeg(far, '#232A3B', '#C9CDD6')}
      {drawLeg(near, '#2E374C', '#F4F5F7')}
      {/* Torso */}
      <path d={`M${x - 10} ${hip.y + 5}C${x - 13} ${hip.y - 22} ${x - 13} ${hip.y - 46} ${x - 7} ${hip.y - 59}Q${x + 3} ${hip.y - 66} ${x + 11} ${hip.y - 58}C${x + 15} ${hip.y - 42} ${x + 12} ${hip.y - 18} ${x + 11} ${hip.y + 5}Z`} fill="#1F6FE5" />
      {/* Head */}
      <g transform={`translate(${x + 4} ${hip.y - 62}) rotate(${look})`}>
        <path d="M-4.500 -10h10v11q-5 4 -10 0z" fill={SKIN_FAR} />
        <path d="M-10 -22C-10 -34 11 -35 11.500 -23L14 -17.500L11.600 -16C11.600 -8 8 -6 3 -6.500C-6 -7 -10 -12 -10 -22Z" fill={SKIN} />
        <path d="M-10.500 -14C-15 -24 -11 -37 1 -37C9 -37 13 -32 12 -27C6 -28 2 -28 -1 -26C-1 -22 -3 -20 -4 -18C-6 -18 -8 -16 -10.500 -14Z" fill="#17120F" />
        <circle cx="7.600" cy="-20.500" r="1.100" fill="#17120F" />
        <path d="M6.500 -11.500q2.500 1.200 4.300 -.6" stroke="#4A2A1A" strokeWidth="1" fill="none" strokeLinecap="round" />
      </g>
      <Arm from={shoulder} to={hand} sleeve="#2F7DF0" skin={SKIN} opacity={handOpacity} />
    </g>
  );
}

function Furniture() {
  return (
    <g>
      {/* Window frame (the night outside is drawn above the darkness) */}
      <rect x="20" y="196" width="98" height="126" rx="3" fill="#FBF6EC" />
      <rect x="14" y="321" width="110" height="7" rx="2" fill="#EFE6D6" />
      {/* Framed print */}
      <rect x="160" y="272" width="42" height="52" rx="2" fill="#6B4630" />
      <rect x="164" y="276" width="34" height="44" fill="#F6EEDD" />
      <circle cx="184" cy="290" r="6" fill="#E88B3A" />
      <path d="M164 312l11-14 8 9 6-6 9 11v8h-34z" fill="#3E7A5E" />
      {/* Floor lamp */}
      <path d="M137 372V541" stroke="#4B3A2E" strokeWidth="3" />
      <ellipse cx="137" cy="542" rx="15" ry="3.500" fill="#4B3A2E" />
      <path d="M125 338h24l9 36h-42z" fill="#F6DFB4" />
      {/* Sofa */}
      <path d="M-12 452q0-14 14-14h82q14 0 14 14v50h-110z" fill="#2F6F73" />
      <rect x="-14" y="486" width="112" height="42" rx="7" fill="#3B858A" />
      <rect x="86" y="470" width="22" height="60" rx="10" fill="#2F6F73" />
      <rect x="44" y="456" width="32" height="32" rx="6" fill="#EFB04E" transform="rotate(-9 60 472)" />
      <path d="M6 530v14M98 530v14" stroke="#3B2A20" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

function NightWindow({ level }: { level: number }) {
  return (
    <g>
      <rect x="26" y="202" width="86" height="114" fill="url(#pf-h-sky)" />
      <circle cx="90" cy="226" r="9" fill="#F4F1DC" />
      <circle cx="86" cy="223" r="8" fill="#1B2F66" />
      {[[38, 218], [52, 232], [66, 214], [44, 250], [74, 250]].map(([x, y]) => <circle key={x} cx={x} cy={y} r=".8" fill="#fff" opacity=".8" />)}
      {/* Neighbours who still have power */}
      <path d="M26 290l14-11 14 11v-6h20v-8h20v14l9-7 9 7v26h-86z" fill="#0B1534" />
      {[[36, 294], [60, 292], [80, 284], [80, 298], [100, 298]].map(([x, y], i) => <rect key={i} x={x} y={y} width="6" height="7" fill="#FFC765" />)}
      <path d="M69 202v114M26 258h86" stroke={level > 0.5 ? '#FBF6EC' : '#3A4366'} strokeWidth="4" />
    </g>
  );
}

function MeterAndCiu({ lt, typed, value }: { lt: number; typed: number; value: string }) {
  const accepted = lt > ACCEPTED_AT;
  const sinceKey = (lt - TYPE_AT) * CPS - typed;
  const active = typed > 0 && sinceKey < 0.6 ? value[typed - 1] : lt > ENTER_AT - 0.08 && lt < ENTER_AT + 0.14 ? 'ok' : null;
  const groups = value.slice(0, typed).match(/.{1,4}/g) ?? [];
  const led = accepted ? '#34D058' : '#FF453A';
  const units = accepted ? 17.3 * easeOut(prog(lt, ACCEPTED_AT, 0.5)) : 0;

  return (
    <g>
      {/* Conduit and the lead between meter and CIU */}
      <path d="M258 0V268M258 322V342" stroke="#D9D3C6" strokeWidth="5" />
      {/* Meter */}
      <rect x="236" y="264" width="44" height="58" rx="5" fill="#ECEEF1" stroke="#B9BEC7" />
      <rect x="241" y="270" width="34" height="15" rx="2" fill="#B9CBB0" />
      <text x="272" y="281" textAnchor="end" className="pf-ciu-lcd" fontSize="9">{units.toFixed(1)}</text>
      <circle cx="245" cy="294" r="2" fill={led} />
      <path d="M252 292h20M252 296h13" stroke="#A3A9B4" strokeWidth="1.500" />
      <rect x="236" y="306" width="44" height="16" rx="4" fill="#CDD1D8" />
      {/* CIU */}
      <rect x={CIU.x + 1} y={CIU.y + 2} width={CIU.w} height={CIU.h} rx="6" fill="#000" opacity=".18" />
      <rect x={CIU.x} y={CIU.y} width={CIU.w} height={CIU.h} rx="6" fill="#F3F4F6" stroke="#C3C8D0" strokeWidth=".6" />
      <rect x={CIU.x + 4} y={CIU.y + 4} width="40" height="17" rx="2" fill="#2A3036" />
      <rect x={CIU.x + 5} y={CIU.y + 5} width="38" height="15" rx="1.300" fill={accepted ? '#BFE8B4' : '#C9DDB9'} />
      {accepted ? (
        <>
          <text x={CIU.x + 24} y={CIU.y + 11.5} textAnchor="middle" className="pf-ciu-lcd" fontSize="4.600">ACCEPTED</text>
          <text x={CIU.x + 24} y={CIU.y + 17.6} textAnchor="middle" className="pf-ciu-lcd" fontSize="5">17.3 kWh</text>
        </>
      ) : typed === 0 ? (
        <text x={CIU.x + 7} y={CIU.y + 11.5} className="pf-ciu-lcd" fontSize="4.100">ENTER TOKEN</text>
      ) : (
        <>
          <text x={CIU.x + 7} y={CIU.y + 11.5} className="pf-ciu-lcd" fontSize="4.100">{groups.slice(0, 3).join(' ')}</text>
          <text x={CIU.x + 7} y={CIU.y + 17.4} className="pf-ciu-lcd" fontSize="4.100">{groups.slice(3).join(' ')}</text>
        </>
      )}
      <circle cx={CIU.x + CIU.w - 6.5} cy={CIU.y + 24.4} r="1.200" fill={led} />
      <path d={`M${CIU.x + 6} ${CIU.y + 24.4}h12`} stroke="#B4BAC4" strokeWidth="1" />
      {CIU_KEYS.map((k) => {
        const p = keyPos(k);
        const on = active === k;
        const cx = p.x + KEY_W / 2, cy = p.y + KEY_H / 2;
        return (
          <g key={k}>
            <rect x={p.x} y={p.y + 0.6} width={KEY_W} height={KEY_H} rx="1.800" fill="#A9AFBA" />
            <rect x={p.x} y={p.y + (on ? 0.6 : 0)} width={KEY_W} height={KEY_H} rx="1.800" fill={k === 'ok' ? (on ? '#1550AE' : '#1F6FE5') : on ? '#B5BBC6' : '#fff'} />
            {k === 'ok' ? <path d={`M${cx + 2} ${cy - 2}v2.200h-4.200m1.500-1.500l-1.500 1.500 1.500 1.500`} fill="none" stroke="#fff" strokeWidth=".8" strokeLinecap="round" strokeLinejoin="round" />
              : k === 'del' ? <path d={`M${cx + 2.4} ${cy}h-4.800m1.700-1.700l-1.700 1.700 1.700 1.700`} fill="none" stroke="#3A3F49" strokeWidth=".8" strokeLinecap="round" strokeLinejoin="round" />
              : <text x={cx} y={cy + 1.9} textAnchor="middle" fontSize="5.400" fontWeight="600" fill="#22262E">{k}</text>}
          </g>
        );
      })}
    </g>
  );
}

/** Close-up fingertip that travels from key to key. */
function Finger({ lt, typed, value, opacity }: { lt: number; typed: number; value: string; opacity: number }) {
  if (opacity <= 0) return null;
  const at = (k: string) => { const p = keyPos(k); return { x: p.x + KEY_W / 2, y: p.y + KEY_H / 2 }; };
  const done = typed >= value.length;
  const from = at(typed > 0 ? value[typed - 1] : value[0]);
  const to = at(done ? 'ok' : value[typed]);
  // Rests on the key just pressed, then moves on to the next one.
  const x = done ? easeInOut(prog(lt, TYPE_AT + value.length / CPS + 0.08, 0.2)) : easeInOut(clamp((((lt - TYPE_AT) * CPS - typed) - 0.35) / 0.65));
  const away = easeInOut(prog(lt, ENTER_AT + 0.15, 0.35));
  const px = lerp(from.x, to.x, x) + away * 14;
  const py = lerp(from.y, to.y, x) + away * 70;
  return (
    <g transform={`translate(${px} ${py + 1.5}) rotate(-24)`} opacity={opacity}>
      <path d="M-4.300 4C-4.300 -2.600 4.300 -2.600 4.300 4L6.800 120H-6.800Z" fill={SKIN} />
      <path d="M-2.500 3.600C-2.500 -.9 2.500 -.9 2.500 3.600V5.400Q0 7 -2.500 5.400Z" fill="#D9A78C" />
      <path d="M-2.600 15q2.600 1.200 5.200 0M-2.400 17q2.400 1.100 4.800 0" fill="none" stroke={SKIN_FAR} strokeWidth=".5" strokeLinecap="round" />
    </g>
  );
}

export default function HouseScene({ lt, token }: { lt: number; token: string }) {
  const typed = typedCount(lt, TYPE_AT, token.length);
  const zoom = easeInOut(prog(lt, ZOOM_IN, 0.7)) * (1 - easeInOut(prog(lt, ZOOM_OUT, 0.7)));

  // Mains returning: a brief dip as the bulbs strike, then steady.
  const s = lt - LIGHTS_AT;
  const light = s < 0 ? 0 : s < 0.1 ? 0.6 : s < 0.2 ? 0.25 : lerp(0.55, 1, easeOut(prog(s, 0.2, 0.5)));

  // Camera: pushes in on the CIU, then pulls back to the room.
  const scale = Math.pow(4.4, zoom);
  const focus: Pt = { x: CIU.x + CIU.w / 2, y: CIU.y + CIU.h / 2 };
  const tx = lerp(focus.x, W / 2, zoom) - focus.x * scale;
  const ty = lerp(focus.y, 305, zoom) - focus.y * scale;

  const phoneX = lerp(-34, 198, 1 - Math.pow(1 - prog(lt, 0, WALK), 1.5)) + 18;
  const flicker = 1 + Math.sin(lt * 11) * 0.04 + Math.sin(lt * 17.3) * 0.03;
  const candle = 1 - light;

  return (
    <div className="pf-scene pf-house">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id="pf-h-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F3DDB6" /><stop offset="1" stopColor="#E9C590" /></linearGradient>
          <linearGradient id="pf-h-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A66E45" /><stop offset="1" stopColor="#6B4128" /></linearGradient>
          <linearGradient id="pf-h-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14265A" /><stop offset="1" stopColor="#3C5797" /></linearGradient>
          <radialGradient id="pf-h-hole"><stop offset="0" stopColor="#000" /><stop offset=".45" stopColor="#000" stopOpacity=".5" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <radialGradient id="pf-h-warm"><stop offset="0" stopColor="#FFE2A0" stopOpacity=".95" /><stop offset=".35" stopColor="#FFD27A" stopOpacity=".4" /><stop offset="1" stopColor="#FFC45A" stopOpacity="0" /></radialGradient>
          <mask id="pf-h-night" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect width={W} height={H} fill="#fff" />
            <circle cx="116" cy="462" r={105 * flicker} fill="url(#pf-h-hole)" opacity=".8" />
            <circle cx={phoneX + 6} cy="396" r="58" fill="url(#pf-h-hole)" opacity=".75" />
            <circle cx={focus.x} cy={focus.y} r="74" fill="url(#pf-h-hole)" opacity={0.45 + 0.5 * zoom} />
          </mask>
        </defs>

        <g transform={`translate(${tx} ${ty}) scale(${scale})`}>
          <rect width={W} height={FLOOR} fill="url(#pf-h-wall)" />
          <rect y={FLOOR} width={W} height={H - FLOOR} fill="url(#pf-h-floor)" />
          <path d={`M0 ${FLOOR + 34}H${W}M0 ${FLOOR + 82}H${W}M70 ${FLOOR}v34M210 ${FLOOR}v34M130 ${FLOOR + 34}v48M262 ${FLOOR + 34}v48`} stroke="#5A3620" strokeWidth="1" opacity=".4" />
          <rect y={FLOOR - 11} width={W} height="11" fill="#FBF3E2" />
          <Furniture />
          {/* Pendant */}
          <path d="M172 0V172" stroke="#4B3A2E" strokeWidth="2" />
          <path d="M144 206q3-34 28-34t28 34z" fill="#2B3342" />
          <MeterAndCiu lt={lt} typed={typed} value={token} />
          <Person lt={lt} handOpacity={1 - clamp(zoom * 2.5)} />
          {/* Candle on a stool in the foreground; the customer passes behind it */}
          <path d="M104 494h26M108 495l-3 48M126 495l3 48" stroke="#7A5236" strokeWidth="4" strokeLinecap="round" />
          <rect x="112.500" y="472" width="8" height="20" rx="1.500" fill="#FFF6DF" />
          <Finger lt={lt} typed={typed} value={token} opacity={clamp((zoom - 0.55) * 3)} />

          <rect width={W} height={H} fill="#050A20" opacity={0.86 * (1 - light)} mask="url(#pf-h-night)" />

          {/* Things that give off light sit above the dark */}
          <NightWindow level={light} />
          {candle > 0 && (
            <g opacity={candle}>
              <circle cx="116.500" cy="462" r={62 * flicker} fill="url(#pf-h-warm)" opacity=".5" />
              <path d="M116.500 472q-5-4 0-14q5 10 0 14z" fill="#FFD36B" transform={`rotate(${Math.sin(lt * 7) * 5} 116.500 472)`} />
            </g>
          )}
          {light > 0 && (
            <g opacity={light}>
              <circle cx="172" cy="214" r="150" fill="url(#pf-h-warm)" opacity=".75" />
              <ellipse cx="172" cy="207" rx="13" ry="6" fill="#FFFBEA" />
              <circle cx="137" cy="358" r="80" fill="url(#pf-h-warm)" opacity=".7" />
              <path d="M125 338h24l9 36h-42z" fill="#FFF0C4" />
            </g>
          )}
        </g>
      </svg>
      <div className="pf-house-scrim" />
      <span className="pf-house-caption" style={{ opacity: 1 - prog(lt, ACCEPTED_AT + 0.3, 0.3) }}>
        <span className="pf-word" style={rise(lt, 0.7, 0.5, 18)}>Enter the token<br />on your meter.</span>
      </span>
      <span className="pf-house-caption">
        <span className="pf-word" style={rise(lt, LIGHTS_AT + 0.35, 0.5, 18)}>And the lights<br />come back on.</span>
      </span>
    </div>
  );
}
