// 소식마다 붙는 그림: 왼쪽은 당한 곳(업종), 오른쪽은 무슨 일이 있었는지(공격 유형이나 글의 성격).
// 정보유출 사건이 하루에 서너 건씩 겹치는 날이 많아서, 한 장짜리 그림 대신 둘을 조합해 카드마다 다르게 보이게 한다.
// 화면(스토리 카드)과 링크 미리보기 이미지(scripts/og)가 같이 쓰므로 Fluent나 CSS 없이 SVG만으로 그린다.
import type { ReactNode } from "react";
import type { AttackType, Nature, Sector } from "../../shared/taxonomy";
import type { Topic } from "../../shared/types";
import { SCENE_TONE } from "./palette";

const BLUE = "#1d70b8";
const NAVY = "#0f385c";
const PALE = "#d2e2f1";
const WHITE = "#ffffff";
const YELLOW = "#ffdd00";
const RED = "#ca3535";
const TEAL = "#28a197";
const ORANGE = "#f47738";

/** 그림 크기. 바닥 선은 아래에서 FLOOR만큼 위 */
export const SCENE = { width: 390, height: 168, floor: 36 };

export type Place =
  | "server" | "shop" | "bank" | "hospital" | "government" | "school" | "factory" | "tower" | "phone" | "office"
  | "cloud" | "laptop" | "bag";
export type Act =
  | "lock" | "leak" | "ransom" | "phishing" | "key" | "crack" | "boxes" | "flood" | "virus" | "insider"
  | "database" | "bug" | "gavel" | "scales" | "magnifier" | "chart";

// 여럿이면 앞의 것이 기본이고, 앞 카드에 이미 나왔을 때 뒤의 것을 쓴다 (브리핑에 자주 겹치는 IT·유통, 정보유출)
const PLACE_OF: Record<Sector, Place[]> = {
  "정부·공공": ["government"],
  금융: ["bank"],
  의료: ["hospital"],
  제조: ["factory"],
  통신: ["tower"],
  교육: ["school"],
  "IT·클라우드": ["server", "cloud", "laptop"],
  "유통·서비스": ["shop", "bag"],
  "에너지·기반시설": ["factory"],
  개인: ["phone"],
};
const ACT_OF: Record<AttackType, Act[]> = {
  랜섬웨어: ["ransom"],
  피싱: ["phishing"],
  정보유출: ["leak", "database", "lock"],
  "취약점 악용": ["crack"],
  제로데이: ["crack"],
  공급망: ["boxes"],
  DDoS: ["flood"],
  "계정 탈취": ["key"],
  내부자: ["insider"],
  악성코드: ["virus"],
};
/** 사건이 아닌 글은 공격 유형보다 글의 성격을 보여준다 */
const NATURE_ACT: Record<Exclude<Nature, "사건">, Act> = {
  "취약점 공지": "bug",
  "체포·수사": "gavel",
  "정책·법규": "scales",
  "연구·리포트": "magnifier",
  "업계 동향": "chart",
};

/** 태그마다의 기본 그림을 먼저, 바꿔 쓸 그림은 뒤에 */
const basicsFirst = <T,>(groups: (T[] | undefined)[]): T[] => {
  const known = groups.filter((g) => g !== undefined);
  return [...known.map((g) => g[0]), ...known.flatMap((g) => g.slice(1))];
};

export interface SceneParts {
  place: Place;
  act: Act;
}

/**
 * 한 브리핑의 소식들에 붙일 그림. 앞에서 이미 쓴 그림은 되도록 피한다.
 * 태그가 여럿이면 아직 안 나온 것을 고르고, 다 나왔으면 첫 태그로 돌아간다 (내용과 다른 그림을 붙이지는 않는다)
 */
export function pickScenes(topics: (Pick<Topic, "nature" | "attackTypes" | "sectors"> | undefined)[]): SceneParts[] {
  const usedPlace = new Set<Place>();
  const usedAct = new Set<Act>();
  const take = <T,>(options: T[], used: Set<T>): T => {
    const pick = options.find((x) => !used.has(x)) ?? options[0];
    used.add(pick);
    return pick;
  };
  return topics.map((t) => {
    const places = basicsFirst((t?.sectors ?? []).map((x) => PLACE_OF[x]));
    const acts = t && t.nature !== "사건" ? [NATURE_ACT[t.nature]] : basicsFirst((t?.attackTypes ?? []).map((x) => ACT_OF[x]));
    return {
      place: take<Place>(places.length ? places : ["office", "server"], usedPlace),
      act: take<Act>(acts.length ? acts : ["lock"], usedAct),
    };
  });
}

// ── 낱개 그림. 가운데가 x=0, 바닥이 y=0이고 위로 90 안쪽, 좌우로 60 안쪽에 그린다 ──

const win = (x: number, y: number, w = 11, h = 13, fill = PALE) => <rect key={`${x},${y}`} x={x} y={y} width={w} height={h} fill={fill} />;
/** 글이 적힌 종이 */
const paper = (x: number, y: number, turn: number, line = RED) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x={-15} y={-19} width={30} height={38} fill={WHITE} />
    <path d="M-9 -9H9M-9 -1H9M-9 7H3" stroke={line} strokeWidth={3.5} />
  </g>
);

const PLACES: Record<Place, ReactNode> = {
  server: (
    <g>
      <rect x={-54} y={-88} width={108} height={88} fill={NAVY} />
      <path d="M-46 -60H46M-46 -31H46" stroke={BLUE} strokeWidth={3} />
      <path d="M-18 -74H20M-18 -45H34M-18 -16H8" stroke={WHITE} strokeWidth={5} />
      <circle cx={-36} cy={-74} r={5} fill={TEAL} />
      <circle cx={-36} cy={-45} r={5} fill={TEAL} />
      <circle cx={-36} cy={-16} r={5} fill={YELLOW} />
    </g>
  ),
  shop: (
    <g>
      <rect x={-52} y={-60} width={104} height={60} fill={WHITE} />
      <rect x={-42} y={-38} width={48} height={26} fill={PALE} />
      <rect x={16} y={-38} width={26} height={38} fill={NAVY} />
      <rect x={-58} y={-86} width={116} height={18} fill={NAVY} />
      <path d="M-34 -77H34" stroke={WHITE} strokeWidth={4} />
      {[-58, -29, 0, 29].map((x, i) => (
        <path key={x} d={`M${x} -68h29v14a14.5 14.5 0 0 1 -29 0Z`} fill={i % 2 ? WHITE : BLUE} stroke={BLUE} strokeWidth={1.5} />
      ))}
    </g>
  ),
  bank: (
    <g>
      <path d="M-58 -58L0 -90L58 -58Z" fill={NAVY} />
      <circle cx={0} cy={-70} r={7} fill={YELLOW} />
      <rect x={-52} y={-58} width={104} height={48} fill={WHITE} />
      {[-44, -19, 6, 31].map((x) => (
        <rect key={x} x={x} y={-54} width={13} height={42} fill={BLUE} />
      ))}
      <rect x={-58} y={-12} width={116} height={12} fill={NAVY} />
    </g>
  ),
  hospital: (
    <g>
      <rect x={-56} y={-54} width={112} height={54} fill={BLUE} />
      <rect x={-30} y={-88} width={60} height={88} fill={WHITE} />
      <path d="M0 -80V-54M-13 -67H13" stroke={RED} strokeWidth={9} />
      <rect x={-11} y={-28} width={22} height={28} fill={NAVY} />
      {[-50, 39].flatMap((x) => [win(x, -44), win(x, -22)])}
    </g>
  ),
  government: (
    <g>
      <path d="M0 -92V-74" stroke={NAVY} strokeWidth={3} />
      <path d="M0 -92H18V-82H0Z" fill={YELLOW} />
      <path d="M-24 -52a24 24 0 0 1 48 0Z" fill={TEAL} />
      <rect x={-58} y={-52} width={116} height={52} fill={NAVY} />
      <rect x={-22} y={-52} width={44} height={52} fill={BLUE} />
      <path d="M-10 0V-26a10 10 0 0 1 20 0V0Z" fill={WHITE} />
      {[-51, -36, 25, 40].flatMap((x) => [win(x, -42), win(x, -21)])}
    </g>
  ),
  school: (
    <g>
      <rect x={-58} y={-46} width={116} height={46} fill={ORANGE} />
      <path d="M-26 -58L0 -90L26 -58Z" fill={NAVY} />
      <rect x={-22} y={-60} width={44} height={60} fill={WHITE} />
      <circle cx={0} cy={-44} r={10} fill={PALE} stroke={NAVY} strokeWidth={3} />
      <path d="M0 -50V-44H5" stroke={NAVY} strokeWidth={2.5} fill="none" />
      <rect x={-9} y={-24} width={18} height={24} fill={NAVY} />
      {[-51, -36, 25, 40].map((x) => win(x, -34, 11, 16, WHITE))}
    </g>
  ),
  factory: (
    <g>
      <rect x={32} y={-88} width={16} height={60} fill={NAVY} />
      <rect x={32} y={-80} width={16} height={8} fill={RED} />
      <path d="M-58 0V-34L-28 -56V-34L2 -56V-34L32 -56V0Z" fill={BLUE} />
      <rect x={32} y={-40} width={26} height={40} fill={BLUE} />
      {[-48, -22, 4, 32].map((x) => win(x, -24, 16, 12, x === 4 ? YELLOW : PALE))}
    </g>
  ),
  tower: (
    <g>
      <path d="M-26 0L0 -70L26 0M-18 -22H18M-11 -42H11M-18 -22L11 -42M18 -22L-11 -42" stroke={NAVY} strokeWidth={5} fill="none" />
      <circle cx={0} cy={-74} r={8} fill={YELLOW} />
      <path d="M-18 -90a22 22 0 0 0 0 32M18 -90a22 22 0 0 1 0 32M-32 -98a38 38 0 0 0 0 48M32 -98a38 38 0 0 1 0 48" stroke={BLUE} strokeWidth={5} fill="none" />
    </g>
  ),
  phone: (
    <g>
      <rect x={-27} y={-92} width={54} height={92} rx={7} fill={NAVY} />
      <rect x={-21} y={-82} width={42} height={68} fill={PALE} />
      <circle cx={0} cy={-60} r={9} fill={BLUE} />
      <path d="M-16 -32a16 16 0 0 1 32 0Z" fill={BLUE} />
      <path d="M-13 -23H13" stroke={WHITE} strokeWidth={5} />
      <circle cx={0} cy={-7} r={3.5} fill={WHITE} />
    </g>
  ),
  office: (
    <g>
      <rect x={-54} y={-62} width={46} height={62} fill={BLUE} />
      <rect x={-8} y={-90} width={56} height={90} fill={NAVY} />
      {[-46, -30].flatMap((x) => [win(x, -52), win(x, -31)])}
      {[0, 15, 30].flatMap((x) => [win(x, -80), win(x, -59, 11, 13, x === 15 ? YELLOW : PALE), win(x, -38)])}
      <rect x={12} y={-18} width={16} height={18} fill={WHITE} />
    </g>
  ),
  cloud: (
    <g>
      <path d="M-24 -30V0M0 -30V0M24 -30V0" stroke={NAVY} strokeWidth={6} />
      <circle cx={-24} cy={-5} r={6} fill={TEAL} />
      <circle cx={0} cy={-5} r={6} fill={YELLOW} />
      <circle cx={24} cy={-5} r={6} fill={TEAL} />
      <path d="M-34 -24a20 20 0 0 1 -3 -40a30 30 0 0 1 56 -12a26 26 0 0 1 15 52Z" fill={BLUE} />
      <path d="M-24 -44H20" stroke={WHITE} strokeWidth={6} />
    </g>
  ),
  laptop: (
    <g>
      <rect x={-44} y={-74} width={88} height={64} rx={4} fill={NAVY} />
      <rect x={-37} y={-67} width={74} height={50} fill={WHITE} />
      <path d="M-28 -55L-18 -46L-28 -37M-10 -36H8" stroke={BLUE} strokeWidth={5} fill="none" />
      <path d="M-60 -10H60L52 0H-52Z" fill={BLUE} />
    </g>
  ),
  bag: (
    <g>
      <path d="M-18 -58V-68a18 18 0 0 1 36 0V-58" stroke={NAVY} strokeWidth={7} fill="none" />
      <path d="M-42 -60H42L48 0H-48Z" fill={BLUE} />
      <path d="M-20 -40a20 20 0 0 0 40 0" stroke={WHITE} strokeWidth={6} fill="none" />
    </g>
  ),
};

const padlock = (open: boolean) => (
  <g>
    <path d={open ? "M-20 -56V-68a21 21 0 0 1 40 -8" : "M-20 -52V-66a20 20 0 0 1 40 0V-52"} stroke={NAVY} strokeWidth={10} fill="none" />
    <rect x={-36} y={-56} width={72} height={56} rx={4} fill={BLUE} />
    <circle cx={0} cy={-33} r={8} fill={WHITE} />
    <rect x={-3} y={-31} width={6} height={18} fill={WHITE} />
  </g>
);

const ACTS: Record<Act, ReactNode> = {
  // 열린 자물쇠: 뚫렸다
  lock: padlock(true),
  // 서류철에서 종이가 빠져나간다
  leak: (
    <g>
      {paper(-4, -58, -10)}
      {paper(28, -70, 14)}
      <path d="M-46 0V-48H-20L-12 -40H26V0Z" fill={NAVY} />
      <path d="M-46 0L-36 -30H38L26 0Z" fill={BLUE} />
    </g>
  ),
  // 데이터 저장소가 새고 있다
  database: (
    <g>
      <path d="M-48 -74V-12a30 12 0 0 0 60 0V-74Z" fill={BLUE} />
      <ellipse cx={-18} cy={-74} rx={30} ry={12} fill={NAVY} />
      <path d="M-48 -53a30 12 0 0 0 60 0M-48 -32a30 12 0 0 0 60 0" stroke={WHITE} strokeWidth={4} fill="none" />
      <path d="M4 -36H46M34 -48L47 -36L34 -24" stroke={RED} strokeWidth={8} fill="none" />
      <circle cx={26} cy={-8} r={5} fill={RED} />
      <circle cx={42} cy={-10} r={4} fill={RED} />
    </g>
  ),
  // 잠긴 화면과 돈
  ransom: (
    <g>
      <rect x={-52} y={-84} width={92} height={64} rx={4} fill={NAVY} />
      <rect x={-46} y={-78} width={80} height={52} fill={RED} />
      <path d="M-15 -54V-61a9 9 0 0 1 18 0V-54" stroke={WHITE} strokeWidth={5} fill="none" />
      <rect x={-20} y={-55} width={28} height={20} fill={WHITE} />
      <path d="M-14 -20H2V-8H16V0H-28V-8H-14Z" fill={NAVY} />
      <circle cx={42} cy={-17} r={17} fill={YELLOW} />
      <path d="M47 -23a7 5 0 0 0 -11 1c0 7 12 3 12 10a7 5 0 0 1 -12 1M42 -29V-5" stroke={NAVY} strokeWidth={3} fill="none" />
    </g>
  ),
  // 낚싯바늘에 걸린 편지
  phishing: (
    <g>
      <g transform="rotate(-6)">
        <rect x={-46} y={-56} width={92} height={56} fill={WHITE} />
        <path d="M-46 -56L0 -24L46 -56" stroke={BLUE} strokeWidth={5} fill="none" />
      </g>
      <path d="M12 -112V-32a16 16 0 0 1 -32 0V-44" stroke={NAVY} strokeWidth={7} fill="none" />
      <path d="M-20 -58L-30 -38H-10Z" fill={NAVY} />
      <circle cx={12} cy={-84} r={7} fill={ORANGE} />
    </g>
  ),
  // 남의 계정 카드와 열쇠
  key: (
    <g>
      <rect x={-52} y={-84} width={74} height={54} fill={WHITE} />
      <rect x={-52} y={-84} width={74} height={11} fill={BLUE} />
      <circle cx={-34} cy={-59} r={7} fill={NAVY} />
      <path d="M-46 -38a12 12 0 0 1 24 0Z" fill={NAVY} />
      <path d="M-14 -58H14M-14 -47H6" stroke={BLUE} strokeWidth={4.5} />
      <g transform="translate(18 -20) rotate(-18)">
        <circle cx={-22} cy={0} r={13} fill="none" stroke={ORANGE} strokeWidth={9} />
        <path d="M-9 0H40M24 0V13M37 0V15" stroke={ORANGE} strokeWidth={9} fill="none" />
      </g>
    </g>
  ),
  // 금이 간 화면
  crack: (
    <g>
      <rect x={-54} y={-82} width={106} height={82} fill={WHITE} />
      <rect x={-54} y={-82} width={106} height={17} fill={NAVY} />
      <circle cx={-44} cy={-73.5} r={3.5} fill={RED} />
      <circle cx={-33} cy={-73.5} r={3.5} fill={YELLOW} />
      <circle cx={-22} cy={-73.5} r={3.5} fill={TEAL} />
      <path d="M-44 -52H-14M-44 -40H-22M-44 -28H-10" stroke={PALE} strokeWidth={6} />
      <path d="M22 -65L6 -44L20 -38L-2 -18L12 -13L4 0H26L28 -14L16 -22L36 -42L22 -48L34 -65Z" fill={RED} />
    </g>
  ),
  // 쌓인 상자 중 하나에 문제가 있다
  boxes: (
    <g>
      <rect x={-52} y={-40} width={48} height={40} fill={BLUE} />
      <rect x={0} y={-40} width={48} height={40} fill={NAVY} />
      <rect x={-27} y={-84} width={48} height={40} fill={RED} />
      <path d="M-28 -40V-26M24 -40V-26" stroke={YELLOW} strokeWidth={9} />
      <path d="M-3 -78V-62" stroke={WHITE} strokeWidth={6} />
      <circle cx={-3} cy={-53} r={3.8} fill={WHITE} />
    </g>
  ),
  // 한곳으로 몰리는 요청
  flood: (
    <g>
      <rect x={10} y={-80} width={42} height={80} fill={NAVY} />
      <path d="M20 -64H42M20 -48H42M20 -32H42" stroke={RED} strokeWidth={6} />
      {[-70, -50, -30, -10].map((y, i) => (
        <path key={y} d={`M${i % 2 ? -54 : -40} ${y}H-6M-16 ${y - 8}L-5 ${y}L-16 ${y + 8}`} stroke={i % 2 ? ORANGE : BLUE} strokeWidth={6} fill="none" />
      ))}
    </g>
  ),
  virus: (
    <g transform="translate(0 -43)">
      {[0, 45, 90, 135].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M-38 0H38" stroke={NAVY} strokeWidth={7} />
          <circle cx={-38} cy={0} r={6.5} fill={NAVY} />
          <circle cx={38} cy={0} r={6.5} fill={NAVY} />
        </g>
      ))}
      <circle cx={0} cy={0} r={26} fill={BLUE} />
      <circle cx={-9} cy={-7} r={6} fill={YELLOW} />
      <circle cx={10} cy={-3} r={4.5} fill={YELLOW} />
      <circle cx={-2} cy={11} r={5} fill={YELLOW} />
    </g>
  ),
  // 서류를 든 사람
  insider: (
    <g>
      <circle cx={-10} cy={-70} r={17} fill={NAVY} />
      <path d="M-46 0V-18a30 30 0 0 1 30 -30H-4a30 30 0 0 1 30 30V0Z" fill={BLUE} />
      {paper(32, -28, 10)}
    </g>
  ),
  bug: (
    <g transform="translate(0 -42)">
      <path d="M-22 -14L-46 -30M-26 5H-52M-22 20L-44 38M22 -14L46 -30M26 5H52M22 20L44 38" stroke={NAVY} strokeWidth={6.5} fill="none" />
      <circle cx={0} cy={-31} r={15} fill={NAVY} />
      <ellipse cx={0} cy={6} rx={29} ry={36} fill={BLUE} />
      <path d="M0 -30V42" stroke={WHITE} strokeWidth={4} />
      <circle cx={-13} cy={-5} r={5} fill={YELLOW} />
      <circle cx={13} cy={-5} r={5} fill={YELLOW} />
      <circle cx={-12} cy={17} r={5} fill={YELLOW} />
      <circle cx={12} cy={17} r={5} fill={YELLOW} />
    </g>
  ),
  gavel: (
    <g>
      <rect x={-50} y={-12} width={64} height={12} fill={NAVY} />
      <g transform="translate(-8 -52) rotate(-32)">
        <rect x={12} y={-5} width={58} height={10} fill={ORANGE} />
        <rect x={-15} y={-28} width={30} height={56} fill={BLUE} />
        <rect x={-19} y={-34} width={38} height={11} fill={NAVY} />
        <rect x={-19} y={23} width={38} height={11} fill={NAVY} />
      </g>
    </g>
  ),
  scales: (
    <g>
      <path d="M0 -86V-6M-40 -70H40" stroke={NAVY} strokeWidth={7} />
      <rect x={-26} y={-9} width={52} height={9} fill={NAVY} />
      <circle cx={0} cy={-86} r={6} fill={YELLOW} />
      <path d="M-40 -70L-56 -34H-24ZM40 -70L24 -34H56Z" stroke={NAVY} strokeWidth={3} fill="none" />
      <path d="M-60 -36H-20a20 18 0 0 1 -40 0ZM20 -36H60a20 18 0 0 1 -40 0Z" fill={BLUE} />
    </g>
  ),
  magnifier: (
    <g>
      <rect x={-50} y={-86} width={62} height={86} fill={WHITE} />
      <path d="M-40 -72H2M-40 -60H-8M-40 -48H-16M-40 -36H-16M-40 -24H-6M-40 -12H2" stroke={PALE} strokeWidth={5} />
      <path d="M29 -23L48 -4" stroke={ORANGE} strokeWidth={11} />
      <circle cx={12} cy={-42} r={24} fill={PALE} stroke={NAVY} strokeWidth={7} />
      <path d="M0 -42L9 -33L25 -51" stroke={BLUE} strokeWidth={6} fill="none" />
    </g>
  ),
  chart: (
    <g>
      <rect x={-50} y={-30} width={22} height={30} fill={BLUE} />
      <rect x={-20} y={-46} width={22} height={46} fill={TEAL} />
      <rect x={10} y={-66} width={22} height={66} fill={NAVY} />
      <path d="M-46 -48L-12 -66L14 -84L42 -96M28 -98L43 -96L36 -82" stroke={ORANGE} strokeWidth={6} fill="none" />
    </g>
  ),
};

const GROUND = SCENE.height - SCENE.floor;

/** 두 그림을 바닥 위에 나란히. 하늘과 바닥은 부르는 쪽이 칠한다 */
export function SceneObjects({ place, act }: SceneParts) {
  return (
    <g>
      <g transform={`translate(112 ${GROUND + 8})`}>{PLACES[place]}</g>
      <g transform={`translate(276 ${GROUND + 8})`}>{ACTS[act]}</g>
    </g>
  );
}

/** 첫 장: 마을을 지키는 방패 */
export function CoverObjects() {
  return (
    <g>
      <circle cx={300} cy={42} r={30} fill={YELLOW} />
      <g transform={`translate(66 ${GROUND + 2}) scale(0.92)`}>{PLACES.bank}</g>
      <g transform={`translate(330 ${GROUND + 2}) scale(0.92)`}>{PLACES.office}</g>
      <g transform="translate(195 62)">
        <path d="M0 -76L-62 -54V-4C-62 40 -36 68 0 82C36 68 62 40 62 -4V-54Z" fill={WHITE} />
        <path d="M0 -63L-51 -45V-4C-51 32 -30 56 0 69Z" fill={BLUE} />
        <path d="M0 -63L51 -45V-4C51 32 30 56 0 69Z" fill={TEAL} />
        <path d="M-25 0L-7 19L27 -20" stroke={WHITE} strokeWidth={11} fill="none" />
      </g>
    </g>
  );
}

/** 마지막 장: 다 읽은 신문과 커피 한 잔 */
function DoneObjects() {
  return (
    <g transform={`translate(0 ${GROUND + 8})`}>
      <g transform="translate(134 0)">
        <rect x={-54} y={-84} width={100} height={84} fill={WHITE} />
        <rect x={-44} y={-74} width={80} height={13} fill={NAVY} />
        <rect x={-44} y={-52} width={36} height={28} fill={BLUE} />
        <path d="M0 -49H36M0 -38H36M0 -27H36M-44 -14H36" stroke={PALE} strokeWidth={5} />
      </g>
      <g transform="translate(262 0)">
        <path d="M-16 -66c-8 -9 8 -13 0 -24M6 -66c-8 -9 8 -13 0 -24" stroke={WHITE} strokeWidth={5} fill="none" />
        <path d="M28 -46h9a13 13 0 0 1 0 27h-11" stroke={NAVY} strokeWidth={8} fill="none" />
        <path d="M-36 -56H30V-14a14 14 0 0 1 -14 14H-22a14 14 0 0 1 -14 -14Z" fill={NAVY} />
        <path d="M-36 -40H30" stroke={ORANGE} strokeWidth={9} />
      </g>
    </g>
  );
}

/** 칸을 가득 채우는 그림. 칸이 그림보다 높거나 넓으면 하늘과 바닥이 이어진다 */
export function Scene({ nature, parts }: { nature: Nature; parts: SceneParts | "cover" | "done" }) {
  const tone = parts === "cover" || parts === "done" ? SCENE_TONE["정책·법규"] : SCENE_TONE[nature];
  // 그림의 빈 하늘은 빼고 맞춘다 (칸이 낮아져도 그림이 덜 작아지게). 첫 장은 방패가 위로 더 솟는다
  const top = parts === "cover" ? -18 : 42;
  return (
    <svg
      viewBox={`0 ${top} ${SCENE.width} ${SCENE.height - top}`}
      preserveAspectRatio="xMidYMax meet"
      width="100%"
      height="100%"
      style={{ display: "block", overflow: "visible" }}
      aria-hidden
    >
      <rect x={-1000} y={GROUND} width={2400} height={SCENE.floor} fill={tone.floor} />
      {parts === "cover" ? <CoverObjects /> : parts === "done" ? <DoneObjects /> : <SceneObjects {...parts} />}
    </svg>
  );
}
