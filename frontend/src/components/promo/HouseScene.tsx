import { clamp, easeInOut, easeOut, lerp, prog, rise } from './timing';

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
/** When each digit lands: an unhurried pace, with a glance at the phone between groups of four. */
const KEY_TIMES = Array.from({ length: 20 }, (_, i) => i * 0.27 + Math.floor(i / 4) * 0.28);
const ENTER_AT = TYPE_AT + KEY_TIMES[KEY_TIMES.length - 1] + 0.6;
const ACCEPTED_AT = ENTER_AT + 0.25;
const ZOOM_OUT = ACCEPTED_AT + 0.9;
const LIGHTS_AT = ZOOM_OUT + 0.4;
const JUMP_AT = LIGHTS_AT + 0.75; // first take-off
const JUMP_AIR = 0.5;
const JUMP_GAP = 0.74; // take-off to take-off
export const HOUSE_DURATION = LIGHTS_AT + 4;

/** Two jumps for joy: height off the floor, knee bend (take-off and landing), and legs tucked in the air. */
function jumpAt(lt: number) {
  let up = 0, crouch = 0, tuck = 0;
  for (const at of [JUMP_AT, JUMP_AT + JUMP_GAP]) {
    const u = prog(lt, at, JUMP_AIR);
    up += 38 * 4 * u * (1 - u);
    tuck += Math.sin(u * Math.PI);
    crouch = Math.max(crouch, Math.sin(prog(lt, at - 0.24, 0.24) * Math.PI), Math.sin(prog(lt, at + JUMP_AIR, 0.24) * Math.PI));
  }
  return { up, crouch, tuck };
}

/** The customer's position: in from the left, slowing to a stop at the meter. */
const walkerX = (lt: number) => lerp(-34, 198, 1 - Math.pow(1 - prog(lt, 0, WALK), 1.5));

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

const UPPER_ARM = 28;
const FOREARM = 25;
const SKIN = '#8D5A3C';
const SKIN_FAR = '#754730';
const SKIN_LINE = '#5E3723';

/** Two-bone limb: where the elbow goes so the wrist reaches its target. */
function elbow(a: Pt, b: Pt, bend = 1): Pt {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = clamp(Math.hypot(dx, dy), 4, UPPER_ARM + FOREARM - 0.1);
  const k = Math.acos(clamp((UPPER_ARM ** 2 + d * d - FOREARM ** 2) / (2 * UPPER_ARM * d), -1, 1));
  const ang = Math.atan2(dy, dx) + k * bend; // 1 bends down and back, -1 the other way (arm raised overhead)
  return { x: a.x + Math.cos(ang) * UPPER_ARM, y: a.y + Math.sin(ang) * UPPER_ARM };
}

/** A limb segment that tapers from one joint to the next. */
function Taper({ a, b, ra, rb, fill }: { a: Pt; b: Pt; ra: number; rb: number; fill: string }) {
  const n = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
  const c = Math.cos(n), s = Math.sin(n);
  return (
    <g fill={fill}>
      <path d={`M${a.x + c * ra} ${a.y + s * ra}L${b.x + c * rb} ${b.y + s * rb}L${b.x - c * rb} ${b.y - s * rb}L${a.x - c * ra} ${a.y - s * ra}Z`} />
      <circle cx={a.x} cy={a.y} r={ra} />
      <circle cx={b.x} cy={b.y} r={rb} />
    </g>
  );
}

const mix = (a: Pt, b: Pt, k: number): Pt => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });

function Arm({ from, wrist, sleeve, skin, point = 0, bend = 1, opacity = 1, holding = false }: {
  from: Pt; wrist: Pt; sleeve: string; skin: string; point?: number; bend?: number; opacity?: number; holding?: boolean;
}) {
  const e = elbow(from, wrist, bend);
  const deg = (Math.atan2(wrist.y - e.y, wrist.x - e.x) * 180) / Math.PI;
  return (
    <g opacity={opacity}>
      <Taper a={e} b={wrist} ra={4.3} rb={2.9} fill={skin} />
      <Taper a={from} b={e} ra={5.4} rb={4.3} fill={skin} />
      {/* Short sleeve */}
      <Taper a={from} b={mix(from, e, 0.62)} ra={7} rb={6.3} fill={sleeve} />
      <g transform={`translate(${wrist.x} ${wrist.y}) rotate(${deg})`} fill={skin}>
        {holding ? (
          <>
            <g transform={`rotate(${-deg - 74})`}><rect x="-2" y="-1.600" width="19" height="3.200" rx="1.200" fill="#15171C" /></g>
            <path d="M-1 -2.900C3 -4.400 7.500 -3.800 7.800 -.6C8 2.800 4 4 -1 2.900Z" />
          </>
        ) : (
          <>
            <path d="M-1 -2.900C2 -3.900 6.500 -3.700 7.600 -2C8.600 .2 7.400 3 5.500 3.300C3 3.700 1 3.300 -1 2.900Z" />
            <path d={`M5.500 -1.900L${lerp(9.5, 12, point)} ${lerp(0.4, -1.8, point)}`} stroke={skin} strokeWidth="2.300" strokeLinecap="round" />
            <path d="M2 2.200L6.200 4" stroke={skin} strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </g>
    </g>
  );
}

function Head({ smile }: { smile: number }) {
  return (
    <g>
      <path d="M-6.500 -16L-6.500 4Q0 7 5 3L3.800 -9Z" fill={SKIN_FAR} />
      <path d="M-8 -14C-10 -20 -11 -30 -6 -35C-1 -39 8 -38 10.500 -32C11.300 -29.500 10.800 -27.800 10.900 -26.200C11.200 -24.500 12.900 -22.200 13.600 -20.500C13.900 -19.300 12.800 -18.900 11.900 -18.700C12 -17.800 12.800 -17.200 12.600 -16.200L11.900 -15.500C12.700 -15 12.500 -13.900 11.800 -13.400C11.300 -12.600 11.800 -11.600 11.400 -10.400C10.700 -8 8 -7.200 5 -7.600C1 -8.200 -4 -10.500 -8 -14Z" fill={SKIN} />
      <path d="M-8.500 -13.500C-12.500 -21 -13 -32 -7 -37C-1 -41 8 -40 11 -33.500C9 -32.700 7 -33.200 4.800 -32.700C3.300 -31.500 3.200 -29 2.400 -25.500L.2 -25.300C-2 -26 -4 -24 -3.800 -21C-3.800 -18 -6 -16 -8.500 -13.500Z" fill="#1A1412" />
      <ellipse cx="-1.200" cy="-21.300" rx="2.200" ry="3.300" fill={SKIN} stroke={SKIN_LINE} strokeWidth=".5" />
      <path d="M6 -28.300Q8.300 -29.600 10.200 -28.300" stroke="#1A1412" strokeWidth="1.100" fill="none" strokeLinecap="round" />
      <ellipse cx="8.500" cy="-25.300" rx="1.500" ry="1.050" fill="#fff" />
      <circle cx="9" cy="-25.300" r=".95" fill="#1A1412" />
      {smile > 0.4 ? (
        <>
          <path d="M12.100 -16Q9.500 -15.600 6.600 -17Q7.200 -11.800 11.700 -12.900Z" fill="#4A1F18" />
          <path d="M12.100 -16Q9.500 -15.600 6.600 -17L7 -15.500Q9.500 -14.300 11.900 -14.700Z" fill="#fff" />
        </>
      ) : (
        <path d="M11.800 -15.500Q10 -15.200 8.700 -16" stroke={SKIN_LINE} strokeWidth=".8" fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}

/** Side-on walker. Foot travel is tied to distance covered, so the feet don't slide. */
function Person({ lt, handOpacity }: { lt: number; handOpacity: number }) {
  const x = walkerX(lt);
  const amp = 0.4 * (1 - easeInOut(prog(lt, WALK - 0.5, 0.5)));
  const phase = ((x + 34) / 80) * Math.PI;

  const { up, crouch, tuck } = jumpAt(lt);
  const joy = easeInOut(prog(lt, JUMP_AT - 0.3, 0.35));

  const leg = (ph: number, stand: number, bend: number) => {
    const thigh = Math.sin(ph) * amp + stand + bend * 0.55;
    const shin = thigh - Math.max(0, Math.cos(ph)) * amp * 1.9 - stand * 0.4 - bend * 1.15; // knee folds as the leg swings forward
    const knee = { x: Math.sin(thigh) * 49, y: Math.cos(thigh) * 49 };
    return { knee, foot: { x: knee.x + Math.sin(shin) * 45, y: knee.y + Math.cos(shin) * 45 }, shin };
  };
  const FAR = 0.13; // feet slightly apart once standing
  const NEAR = -0.1;
  const planted = Math.max(leg(phase, NEAR, crouch).foot.y, leg(phase + Math.PI, FAR, crouch).foot.y);
  const near = leg(phase, NEAR, crouch + tuck * 0.75);
  const far = leg(phase + Math.PI, FAR, crouch + tuck * 0.5);
  const hip: Pt = { x, y: FLOOR - 6 - planted - up };
  const shoulder: Pt = { x: x - 1, y: hip.y - 49 };

  // Free hand: swings, reaches for the keypad, then drops once the power is back.
  const reach = easeInOut(prog(lt, WALK - 0.15, 0.5)) * (1 - easeInOut(prog(lt, LIGHTS_AT + 0.15, 0.7)));
  const sw = 0.1 - Math.sin(phase) * amp * 0.9;
  const hang: Pt = { x: shoulder.x + Math.sin(sw) * 51, y: shoulder.y + Math.cos(sw) * 51 };
  const work: Pt = { x: lerp(hang.x, CIU.x - 1, reach), y: lerp(hang.y, CIU.y + 44, reach) };
  // Both arms go up for the jumps, phone still in hand, and dip with each landing.
  const wrist = mix(work, { x: shoulder.x - 24, y: shoulder.y - 42 + crouch * 13 }, joy);
  const farShoulder: Pt = { x: x + 4, y: shoulder.y + 1 };
  const phoneWrist = mix({ x: x + 17, y: shoulder.y + 23 }, { x: x + 25, y: shoulder.y - 41 + crouch * 13 }, joy);
  // Looks down at the phone, across to the keypad, then up at the light.
  const look = 10 * (1 - prog(lt, WALK - 0.2, 0.4)) - 11 * easeInOut(prog(lt, LIGHTS_AT + 0.2, 0.5));

  const drawLeg = (l: typeof near, jeans: string, shoe: string) => (
    <g transform={`translate(${hip.x} ${hip.y})`}>
      <g transform={`translate(${l.foot.x} ${l.foot.y}) rotate(${(-l.shin * 180 * amp) / 0.4 / Math.PI + tuck * 26})`}>
        <path d="M-5.500 -5H4.500C6 -2 13 -1.500 14.500 3.500H-6C-7 0 -6.500 -3 -5.500 -5Z" fill={shoe} />
        <path d="M-6.300 3H14.600Q15 6 13 6H-5.500Q-6.500 6 -6.300 3Z" fill="#fff" />
      </g>
      <Taper a={{ x: 0, y: 0 }} b={l.knee} ra={11} rb={7.2} fill={jeans} />
      <Taper a={l.knee} b={{ x: lerp(l.knee.x, l.foot.x, 0.86), y: lerp(l.knee.y, l.foot.y, 0.86) }} ra={7.2} rb={5.2} fill={jeans} />
    </g>
  );

  return (
    <g>
      <ellipse cx={x + 3} cy={FLOOR + 2} rx={30 - up * 0.3} ry={4 - up * 0.04} fill="#000" opacity={0.22 - up * 0.003} />
      <Arm from={farShoulder} wrist={phoneWrist} sleeve="#1857B8" skin={SKIN_FAR} holding />
      {drawLeg(far, '#26304A', '#3A4152')}
      {drawLeg(near, '#33405F', '#5C667E')}
      <g transform={`translate(${x} ${hip.y})`}>
        <g transform={`translate(1 -54.500) rotate(${look})`}><Head smile={joy} /></g>
        {/* T-shirt */}
        <path d="M-12.500 9C-13 -6 -15.500 -34 -11 -48Q-9 -56 -5 -58Q1 -54 6 -58C12 -55 15 -44 14.500 -32C14 -18 12.500 -6 12.800 9Q0 12.500 -12.500 9Z" fill="#1F6FE5" />
        <path d="M-12.500 9C-13 -6 -15.500 -34 -11 -48Q-9 -56 -5 -58C-9 -44 -9 -14 -6 10.200Q-9.500 10 -12.500 9Z" fill="#1A5FC8" />
        <path d="M-5.600 -58Q1 -52.500 6.600 -58" fill="none" stroke="#1550AE" strokeWidth="1.800" strokeLinecap="round" />
      </g>
      <Arm from={shoulder} wrist={wrist} sleeve="#2B79EE" skin={SKIN} point={reach} bend={1 - 2 * joy} opacity={handOpacity} />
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
  const active = typed > 0 && lt - TYPE_AT - KEY_TIMES[typed - 1] < 0.15 ? value[typed - 1] : lt > ENTER_AT && lt < ENTER_AT + 0.2 ? 'ok' : null;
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

/** Close-up of the customer's hand, index finger out, moving from key to key. */
function Hand({ lt, typed, value, opacity }: { lt: number; typed: number; value: string; opacity: number }) {
  if (opacity <= 0) return null;
  const at = (k: string) => { const p = keyPos(k); return { x: p.x + KEY_W / 2, y: p.y + KEY_H / 2 }; };
  const from = at(typed > 0 ? value[typed - 1] : value[0]);
  const to = at(typed < value.length ? value[typed] : 'ok');
  // Rests on the key just pressed, lifts, and lands on the next one as it registers.
  const leave = (typed > 0 ? TYPE_AT + KEY_TIMES[typed - 1] : TYPE_AT - 0.4) + 0.1;
  const land = typed < value.length ? TYPE_AT + KEY_TIMES[typed] : ENTER_AT;
  const move = easeInOut(prog(lt, leave, land - leave));
  const lift = Math.sin(move * Math.PI);
  const away = easeInOut(prog(lt, ENTER_AT + 0.2, 0.45));
  const px = lerp(from.x, to.x, move) + lift * 0.8 + away * 22;
  const py = lerp(from.y, to.y, move) + lift * 1.8 + away * 75;
  const line = { fill: 'none', stroke: SKIN_LINE, strokeWidth: 0.45, strokeLinecap: 'round' as const };
  return (
    <g transform={`translate(${px} ${py - 0.5}) rotate(-20)`} opacity={opacity}>
      {/* Forearm and back of the hand */}
      <path d="M1.500 50C2.500 62 1 90 -1 130H25C23.500 90 20 62 20.500 50Z" fill="url(#pf-h-skin)" />
      <path d="M-3.700 25C-5.500 33 -5 44 .5 54Q10 59 20.500 54C24.500 45 24.500 34 22.500 26Z" fill="url(#pf-h-skin)" />
      {/* Thumb, tucked alongside */}
      <path d="M1 50C-6 46 -9.800 40 -9.600 33.500C-9.500 29.500 -5.200 29 -4.700 32.500C-4.300 36 -2 38 1 40Z" fill={SKIN} stroke={SKIN_LINE} strokeWidth=".4" />
      <path d="M-9 33.600C-8.700 30.800 -6.200 30.600 -5.800 33Q-7.200 34.800 -9 33.600Z" fill="#C99B80" />
      {/* Curled middle, ring and little fingers */}
      <rect x="16.600" y="22.500" width="6" height="12.500" rx="3" fill={SKIN_FAR} stroke={SKIN_LINE} strokeWidth=".4" />
      <rect x="10.300" y="19.500" width="6.600" height="15" rx="3.200" fill="#81503A" stroke={SKIN_LINE} strokeWidth=".4" />
      <rect x="3.700" y="17.800" width="6.900" height="16.500" rx="3.400" fill={SKIN} stroke={SKIN_LINE} strokeWidth=".4" />
      {/* Index finger */}
      <path d="M-3 3C-3 -1.300 3 -1.300 3 3C3 8 3.500 9 3.400 12C3.300 17 4 22 4.200 32Q0 36 -3.900 31C-4.100 22 -3.300 17 -3.400 12C-3.500 9 -3 8 -3 3Z" fill={SKIN} />
      <path d="M3 3C3 8 3.500 9 3.400 12C3.300 17 4 22 4.200 31M-3.900 30C-4.100 22 -3.300 17 -3.400 12C-3.500 9 -3 8 -3 3" {...line} />
      <path d="M-1.900 3.200C-1.900 -.3 1.900 -.3 1.900 3.200V4.500Q0 5.900 -1.900 4.500Z" fill="#D3A78E" />
      <path d="M-1.900 9.400q1.900 .8 3.800 0M-1.800 10.700q1.800 .7 3.600 0M-2.100 19.400q2.100 1 4.200 0M-1.900 20.900q1.900 .8 3.800 0" {...line} />
      <path d="M5.700 22.500q1.500 .7 3 0M12.200 24q1.400 .6 2.800 0" {...line} />
      {/* Watch strap */}
      <path d="M1.300 66Q11 69.500 20.900 66L21.200 73Q11 76.500 1 73Z" fill="#20242C" />
    </g>
  );
}

export default function HouseScene({ lt, token }: { lt: number; token: string }) {
  const typed = KEY_TIMES.filter((k) => lt >= TYPE_AT + k).length;
  const zoom = easeInOut(prog(lt, ZOOM_IN, 0.7)) * (1 - easeInOut(prog(lt, ZOOM_OUT, 0.7)));

  // Mains returning: a brief dip as the bulbs strike, then steady.
  const s = lt - LIGHTS_AT;
  const light = s < 0 ? 0 : s < 0.1 ? 0.6 : s < 0.2 ? 0.25 : lerp(0.55, 1, easeOut(prog(s, 0.2, 0.5)));

  // Camera: pushes in on the CIU, then pulls back to the room.
  const scale = Math.pow(4.4, zoom);
  const focus: Pt = { x: CIU.x + CIU.w / 2, y: CIU.y + CIU.h / 2 };
  const tx = lerp(focus.x, W / 2, zoom) - focus.x * scale;
  const ty = lerp(focus.y, 305, zoom) - focus.y * scale;

  const phoneX = walkerX(lt) + 17;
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
          <linearGradient id="pf-h-skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={SKIN} /><stop offset="1" stopColor={SKIN_FAR} /></linearGradient>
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
          <Person lt={lt} handOpacity={1 - clamp((zoom - 0.45) * 9)} />
          {/* Candle on a stool in the foreground; the customer passes behind it */}
          <path d="M104 494h26M108 495l-3 48M126 495l3 48" stroke="#7A5236" strokeWidth="4" strokeLinecap="round" />
          <rect x="112.500" y="472" width="8" height="20" rx="1.500" fill="#FFF6DF" />
          <Hand lt={lt} typed={typed} value={token} opacity={clamp((zoom - 0.45) * 9)} />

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
