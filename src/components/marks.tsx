// 목록과 상세 패널에서 쓰는 작은 시각 표지들
import {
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
import type { ReactNode } from "react";
import type { Nature, Region } from "../../shared/taxonomy";
import { STRINGS, tagLabel, type Lang } from "../i18n";
import { pct } from "./format";
import { ALERT, NATURE_TEXT } from "./palette";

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
  icon: {
    display: "inline-flex",
    // 제목 첫 줄(24px)의 가운데에 맞춘다
    height: "24px",
    alignItems: "center",
    fontSize: "20px",
    color: tokens.colorNeutralForeground3,
  },
  flag: {
    display: "inline-flex",
    alignItems: "center",
    flexShrink: 0,
    height: "18px",
    padding: "0 6px",
    boxSizing: "border-box",
    borderRadius: tokens.borderRadiusSmall,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase200,
    lineHeight: "16px",
    fontWeight: tokens.fontWeightSemibold,
    whiteSpace: "nowrap",
  },
  flagAlert: {
    color: ALERT,
    backgroundColor: "#1F0D0D",
    border: "1px solid #5A2222",
  },
  flagMono: { fontFamily: tokens.fontFamilyMonospace, fontVariantNumeric: "tabular-nums" },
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

/** 목록 앞의 성격 아이콘. 색은 옆의 NatureMark가 나타내므로 여기서는 모양만 (줄마다 색 타일이 서면 '주목'이 묻힌다) */
export function NatureIcon({ nature }: { nature: Nature }) {
  const s = useStyles();
  const Icon = NATURE_ICON[nature];
  return (
    <span className={s.icon} aria-hidden>
      <Icon />
    </span>
  );
}

/** 네모난 작은 표지. alert는 지금 위험한 것에만 (주목, 랜섬웨어 악용, CVSS 9 이상, KEV 등재) */
export function Flag({ tone, mono, children }: { tone?: "alert"; mono?: boolean; children: ReactNode }) {
  const s = useStyles();
  return <span className={mergeClasses(s.flag, tone === "alert" && s.flagAlert, mono && s.flagMono)}>{children}</span>;
}

/** 성격: 색 사각형 + 라벨 (Defender의 심각도 표시처럼 조용하게) */
export function NatureMark({ nature, lang, className }: { nature: Nature; lang: Lang; className?: string }) {
  const s = useStyles();
  return (
    <span className={mergeClasses(s.nature, className)}>
      <span className={s.square} style={{ backgroundColor: NATURE_TEXT[nature] }} aria-hidden />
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
      ? ALERT
      : level === 2
        ? tokens.colorNeutralForeground1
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
