// 목록과 상세 패널에서 쓰는 작은 시각 표지들
import {
  AvatarGroup,
  AvatarGroupItem,
  Caption1,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import {
  BugRegular,
  DocumentSearchRegular,
  GavelRegular,
  ScalesRegular,
  ShieldErrorRegular,
  type FluentIcon,
} from "@fluentui/react-icons";
import type { Nature, Region } from "../../shared/taxonomy";
import { STRINGS, tagLabel, type Lang } from "../i18n";
import { pct } from "./format";
import { ACCENT, ALERT, WARN } from "./theme";

export const NATURE_COLOR: Record<Nature, string> = {
  사건: tokens.colorPaletteRedBackground3,
  "취약점 공지": tokens.colorPaletteDarkOrangeBackground3,
  "체포·수사": tokens.colorPaletteBerryBackground3,
  "정책·법규": tokens.colorPaletteBlueBorderActive,
  "연구·리포트": tokens.colorPaletteTealBorderActive,
  "업계 동향": tokens.colorNeutralForeground3,
};

export const NATURE_ICON: Record<Nature, FluentIcon> = {
  사건: ShieldErrorRegular,
  "취약점 공지": BugRegular,
  "체포·수사": GavelRegular,
  "정책·법규": ScalesRegular,
  "연구·리포트": DocumentSearchRegular,
  "업계 동향": DocumentSearchRegular,
};

const useStyles = makeStyles({
  // 지난 방문 이후 새 소식
  fresh: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
  },
  freshDot: {
    width: "6px",
    height: "6px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorBrandBackground,
  },
  nature: { display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" },
  square: { width: "8px", height: "8px", borderRadius: "2px", flexShrink: 0 },
  avatars: { display: "inline-flex", alignItems: "center" },
  tile: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    borderRadius: tokens.borderRadiusLarge,
  },
  // 다른 Fluent 아이콘(20px 칸 안에 그림 16px 남짓)과 크기·굵기를 맞춘다
  monogram: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "16px",
    height: "16px",
    borderRadius: "3px",
    border: `1.5px solid currentColor`,
    fontSize: "8px",
    fontWeight: tokens.fontWeightBold,
    letterSpacing: "0.02em",
    lineHeight: 1,
    boxSizing: "border-box",
  },
  // 속이 찬 모양: 바탕을 아이콘 색으로 채우고 글자는 바탕색으로 뒤집는다
  monogramFilled: { backgroundColor: "currentColor" },
  monogramFilledText: { color: tokens.colorNeutralBackground1 },
  epss: { display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" },
  bars: { display: "inline-flex", gap: "2px" },
  bar: { width: "6px", height: "10px", borderRadius: "1px", backgroundColor: tokens.colorNeutralStroke2 },
});

// 성격별 머리띠 바탕: 모바일 스토리 카드와 상세 패널 머리띠가 같은 색을 쓴다.
// 검은 바탕에 성격 색을 옅게 섞은 세 단계 (시작 · 중간 · 끝). 흰 글자가 그대로 읽힌다.
const NATURE_STOPS: Record<Nature, [string, string, string]> = {
  사건: ["#0A0A0A", "#2A0C0E", "#3D1013"],
  "취약점 공지": ["#0A0A0A", "#2A1A06", "#3D2607"],
  "체포·수사": ["#0A0A0A", "#1F1030", "#2C1745"],
  "정책·법규": ["#0A0A0A", "#0B1C33", "#0F2848"],
  "연구·리포트": ["#0A0A0A", "#08240F", "#0B3516"],
  "업계 동향": ["#0A0A0A", "#161616", "#202020"],
};

export function natureGradient(nature: Nature, deg = 155): string {
  const [a, b, c] = NATURE_STOPS[nature];
  return `linear-gradient(${deg}deg, ${a} 0%, ${b} 55%, ${c} 100%)`;
}

/** 성격별 글자색 (검은 바탕 위 라벨용): 사건은 경보 빨강, 취약점은 주의 노랑, 나머지는 강조 초록 계열 */
export const NATURE_TEXT: Record<Nature, string> = {
  사건: ALERT,
  "취약점 공지": WARN,
  "체포·수사": "#C4A7FF",
  "정책·법규": "#7CB7FF",
  "연구·리포트": ACCENT,
  "업계 동향": "#C9D1D9",
};

// 성격별 아이콘 타일 색 (옅은 배경 + 진한 아이콘, 다크 모드에서는 토큰이 알아서 바뀐다)
const NATURE_TINT: Record<Nature, { bg: string; fg: string }> = {
  사건: { bg: tokens.colorPaletteRedBackground1, fg: tokens.colorPaletteRedForeground1 },
  "취약점 공지": { bg: tokens.colorPaletteDarkOrangeBackground1, fg: tokens.colorPaletteDarkOrangeForeground1 },
  "체포·수사": { bg: tokens.colorPaletteBerryBackground1, fg: tokens.colorPaletteBerryForeground1 },
  "정책·법규": { bg: tokens.colorPaletteBlueBackground2, fg: tokens.colorPaletteBlueForeground2 },
  "연구·리포트": { bg: tokens.colorPaletteTealBackground2, fg: tokens.colorPaletteTealForeground2 },
  "업계 동향": { bg: tokens.colorNeutralBackground3, fg: tokens.colorNeutralForeground3 },
};

/** 목록 앞의 40px 아이콘 타일: 성격을 색과 모양으로 한눈에 */
/** bare: 배경 상자 없이 아이콘만 (휴대폰 목록에서 폭을 아끼려고) */
export function NatureTile({ nature, size = 40, bare }: { nature: Nature; size?: number; bare?: boolean }) {
  const s = useStyles();
  const Icon = NATURE_ICON[nature];
  const c = NATURE_TINT[nature];
  return (
    <span
      className={s.tile}
      style={{
        width: size,
        height: size,
        backgroundColor: bare ? undefined : c.bg,
        color: c.fg,
        fontSize: bare ? size : Math.round(size * 0.5),
      }}
      aria-hidden
    >
      <Icon />
    </span>
  );
}

/** 여러 출처를 묶은 토픽: 출처 이니셜 아바타를 겹쳐 보여준다 (まとめ라는 신호) */
export function SourceAvatars({ sources, max = 3 }: { sources: string[]; max?: number }) {
  const s = useStyles();
  return (
    <span className={s.avatars}>
      <AvatarGroup layout="stack" size={20} aria-hidden>
        {sources.slice(0, max).map((n) => (
          <AvatarGroupItem key={n} name={n} color="colorful" />
        ))}
      </AvatarGroup>
    </span>
  );
}

/** 성격: 색 사각형 + 라벨 (Defender의 심각도 표시처럼 조용하게) */
export function NatureMark({ nature, lang, className }: { nature: Nature; lang: Lang; className?: string }) {
  const s = useStyles();
  return (
    <span className={mergeClasses(s.nature, className)}>
      <span className={s.square} style={{ backgroundColor: NATURE_COLOR[nature] }} aria-hidden />
      {tagLabel(lang, nature)}
    </span>
  );
}

/** 탐색 메뉴용 지역 아이콘. 국기 대신 글자 표지를 써서 아이콘 크기·선 두께를 맞춘다. */
/** 지역 머리글자 아이콘. filled면 선택된 메뉴처럼 속이 찬 모양 (Fluent 아이콘의 Filled와 짝) */
export function RegionMonogram({ region, filled }: { region: Exclude<Region, "INTL">; filled?: boolean }) {
  const s = useStyles();
  return (
    <span className={mergeClasses(s.monogram, filled && s.monogramFilled)} aria-hidden>
      <span className={filled ? s.monogramFilledText : undefined}>{region}</span>
    </span>
  );
}

/** EPSS: 막대 3칸(낮음·중간·높음) + 퍼센트 */
export function EpssMark({
  epss,
  percentile,
  tip,
}: {
  epss: number | null;
  percentile: number | null;
  tip: (p: string, top: string) => string;
}) {
  const s = useStyles();
  if (epss == null) return <Caption1>–</Caption1>;
  const level = epss >= 0.1 ? 3 : epss >= 0.01 ? 2 : 1;
  const color =
    level === 3
      ? tokens.colorPaletteRedBackground3
      : level === 2
        ? tokens.colorPaletteDarkOrangeBackground3
        : tokens.colorNeutralForeground3;
  return (
    <Tooltip relationship="description" content={tip(pct(epss, 2), pct(1 - (percentile ?? 0), 1))}>
      <span className={s.epss}>
        <span className={s.bars} aria-hidden>
          {[1, 2, 3].map((i) => (
            <span key={i} className={s.bar} style={i <= level ? { backgroundColor: color } : undefined} />
          ))}
        </span>
        {pct(epss)}
      </span>
    </Tooltip>
  );
}

/** 지난 방문 이후 새로 수집된 소식 */
export function FreshMark({ lang }: { lang: Lang }) {
  const s = useStyles();
  return (
    <span className={s.fresh}>
      <span className={s.freshDot} aria-hidden />
      {STRINGS[lang].newBadge}
    </span>
  );
}
