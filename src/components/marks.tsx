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
import type { Nature } from "../../shared/taxonomy";
import { STRINGS, tagLabel, type Lang } from "../i18n";
import { pct } from "./format";
import { ALERT, ALERT_SOFT, NATURE_TEXT } from "./palette";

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
    width: "8px",
    height: "8px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorBrandBackground,
  },
  nature: { display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" },
  square: { width: "10px", height: "10px", flexShrink: 0 },
  icon: {
    display: "inline-flex",
    // 제목 첫 줄(28px)의 가운데에 맞춘다
    height: "28px",
    alignItems: "center",
    fontSize: "20px",
    color: tokens.colorNeutralForeground3,
  },
  flag: {
    display: "inline-flex",
    alignItems: "center",
    flexShrink: 0,
    height: "24px",
    padding: "0 8px",
    boxSizing: "border-box",
    borderRadius: tokens.borderRadiusSmall,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase200,
    lineHeight: "22px",
    fontWeight: tokens.fontWeightSemibold,
    whiteSpace: "nowrap",
  },
  flagAlert: {
    color: ALERT,
    backgroundColor: ALERT_SOFT,
    border: `1px solid ${ALERT}`,
  },
  flagNumber: { fontVariantNumeric: "tabular-nums" },
  epss: { display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" },
  bars: { display: "inline-flex", gap: "2px" },
  bar: { width: "6px", height: "12px", backgroundColor: tokens.colorNeutralStroke2 },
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
export function Flag({ tone, number, children }: { tone?: "alert"; number?: boolean; children: ReactNode }) {
  const s = useStyles();
  return <span className={mergeClasses(s.flag, tone === "alert" && s.flagAlert, number && s.flagNumber)}>{children}</span>;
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
