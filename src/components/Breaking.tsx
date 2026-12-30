// 속보 띠: 최근 6시간 안에 처음 보도된 사건 헤드라인을 하나씩 돌려 보여준다. 누르면 그 토픽 상세가 열린다.
// 휴대폰은 헤더 바로 아래 화면 폭 띠(strip), 데스크톱은 브리핑 맨 위 빨간 테두리 상자(banner).
import { makeStyles, mergeClasses, tokens } from "@fluentui/react-components";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Topic } from "../../shared/types";
import { STRINGS, type Lang } from "../i18n";
import { relativeTime } from "./format";
import { useMotion } from "./motion";
import { ALERT_FILL, ALERT_SOFT } from "./palette";
import { shortHeadline, titleOf } from "./text";

const HOURS = 6;
const MAX = 3;
const ROTATE_MS = 6000;

export function breakingTopics(topics: Topic[], now = Date.now()): Topic[] {
  const since = now - HOURS * 3600_000;
  return topics
    .filter((x) => x.nature === "사건" && Date.parse(x.firstSeen) >= since)
    .sort((a, b) => b.firstSeen.localeCompare(a.firstSeen))
    .slice(0, MAX);
}

const useStyles = makeStyles({
  bar: {
    display: "flex",
    alignItems: "stretch",
    width: "100%",
    boxSizing: "border-box",
    padding: 0,
    border: "none",
    font: "inherit",
    textAlign: "left",
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorNeutralBackground1,
    cursor: "pointer",
    ":hover": { backgroundColor: ALERT_SOFT },
    ":focus-visible": { outline: `3px solid ${tokens.colorStrokeFocus2}`, outlineOffset: "-3px" },
  },
  // 휴대폰: 헤더 아래 화면 폭 전체, 헤드라인 두 줄까지. 높이를 고정해서 헤드라인이 바뀔 때 아래 스토리가 밀리지 않는다
  strip: {
    height: "64px",
    margin: "0 -16px",
    width: "calc(100% + 32px)",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  banner: { margin: "0 0 28px", border: `2px solid ${ALERT_FILL}` },
  label: {
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    padding: "0 16px",
    fontSize: "17px",
    fontWeight: tokens.fontWeightBold,
    color: "#ffffff",
    backgroundColor: ALERT_FILL,
  },
  labelStrip: { padding: "0 12px", fontSize: tokens.fontSizeBase300 },
  headline: {
    flex: 1,
    minWidth: 0,
    alignSelf: "center",
    padding: "10px 18px",
    fontSize: "18px",
    lineHeight: "28px",
    fontWeight: tokens.fontWeightBold,
    textDecorationLine: "underline",
    textDecorationThickness: "1px",
    textUnderlineOffset: "4px",
    ":hover": { textDecorationThickness: "2px" },
  },
  headlineStrip: {
    margin: "0 14px",
    padding: 0,
    fontSize: tokens.fontSizeBase300,
    lineHeight: "24px",
    fontWeight: tokens.fontWeightSemibold,
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
  meta: {
    flexShrink: 0,
    alignSelf: "center",
    display: "flex",
    gap: "12px",
    paddingRight: "18px",
    fontSize: tokens.fontSizeBase300,
    color: tokens.colorNeutralForeground3,
    fontVariantNumeric: "tabular-nums",
  },
});

export function BreakingBar(p: { lang: Lang; topics: Topic[]; onOpen: (id: string) => void; variant: "strip" | "banner" }) {
  const s = useStyles();
  const m = useMotion();
  const t = STRINGS[p.lang];
  const [tick, setTick] = useState(0);
  const [minute, setMinute] = useState(0);
  // 마우스를 올렸거나 포커스가 있는 동안은 넘기지 않는다 (읽던 헤드라인이 누르는 순간 바뀌지 않게)
  const hold = useRef(false);
  // 6초마다 다음 헤드라인 (움직임 줄이기 설정이면 넘기지 않는다). 1분마다 다시 골라 6시간이 지난 건 빠지게 한다
  useEffect(() => {
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const rotate = still ? 0 : window.setInterval(() => !hold.current && setTick((n) => n + 1), ROTATE_MS);
    const repick = window.setInterval(() => setMinute((n) => n + 1), 60_000);
    return () => {
      window.clearInterval(rotate);
      window.clearInterval(repick);
    };
  }, []);
  const items = useMemo(() => breakingTopics(p.topics), [p.topics, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items.length) return null;
  const i = tick % items.length;
  const x = items[i];
  const title = shortHeadline(p.lang, titleOf(p.lang, x));
  const strip = p.variant === "strip";
  return (
    <button
      type="button"
      className={mergeClasses(s.bar, strip ? s.strip : s.banner)}
      onClick={() => p.onOpen(x.id)}
      onMouseEnter={() => (hold.current = true)}
      onMouseLeave={() => (hold.current = false)}
      onFocus={() => (hold.current = true)}
      onBlur={() => (hold.current = false)}
    >
      <span className={mergeClasses(s.label, strip && s.labelStrip)}>{t.breaking}</span>
      <span key={x.id} className={mergeClasses(s.headline, strip && s.headlineStrip, m.fade)}>
        {title}
      </span>
      {/* 휴대폰은 폭이 좁아 헤드라인만 (시각은 눌러서 여는 상세에 있다) */}
      {!strip && (
        <span className={s.meta}>
          <span>{relativeTime(p.lang, x.firstSeen)}</span>
          {items.length > 1 && (
            <span>
              {i + 1}/{items.length}
            </span>
          )}
        </span>
      )}
    </button>
  );
}
