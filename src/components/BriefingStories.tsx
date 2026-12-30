// 모바일 브리핑: 인스타그램 스토리처럼 카드가 자동으로 넘어간다.
// - 위쪽 진행 막대가 차면 다음 카드로 (CSS 애니메이션의 끝 = 넘김 신호)
// - 화면 왼쪽 1/3 탭은 이전, 나머지는 다음 / 꾹 누르면 멈춤 / 옆으로 밀어 넘기기
// - 배경은 흰 바탕에 여러 색이 번지는 그림이다. 한 가지 색으로 칠하지 않는다. 카드마다 성격 색과 번지는 자리가 달라 넘긴 것이 느껴진다
// - 동작 줄이기 설정이면 자동 넘김 없이 시작 (탭과 밀기로만)
import { Button, makeStyles, mergeClasses, tokens } from "@fluentui/react-components";
import {
  ArrowClockwiseRegular,
  ArrowRightRegular,
  PauseRegular,
  PlayRegular,
  ShieldRegular,
} from "@fluentui/react-icons";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Briefing, Topic } from "../../shared/types";
import { REGION_LABELS, STRINGS, tagLabel, type Lang } from "../i18n";
import { NATURE_ICON } from "./marks";
import { mesh, NATURE_TEXT, natureColors } from "./palette";
import { Typewriter } from "./Typewriter";
import { pendingEn, textOf } from "./text";
import { nb } from "./NoBreak";
import { sg } from "./theme";

const COVER_MS = 5000;
const ITEM_MS = 9000;

const useStyles = makeStyles({
  frame: {
    position: "relative",
    // 헤더(56)와 속보 띠(64)를 뺀 화면에 '자세히 보기'까지 들어가게. svh를 모르는 브라우저는 앞의 값
    height: ["600px", "clamp(500px, calc(100svh - 124px), 620px)"],
    overflow: "hidden",
    color: tokens.colorNeutralForeground1,
    // 모서리 없이 화면 폭 전체 (속보 띠와 한 덩어리)
    margin: "0 -16px",
    userSelect: "none",
    WebkitUserSelect: "none",
    touchAction: "pan-y",
    WebkitTapHighlightColor: "transparent",
    ":focus-visible": { outline: `3px solid ${tokens.colorStrokeFocus2}`, outlineOffset: "-3px" },
  },
  // 배경은 카드마다 새로 그려서 부드럽게 바뀐다
  bg: {
    position: "absolute",
    inset: 0,
    animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
    animationDuration: tokens.durationSlow,
    "@media (prefers-reduced-motion: reduce)": { animationName: "none" },
  },
  emblem: { position: "absolute", top: "40px", right: "-46px", fontSize: "188px", lineHeight: 0, opacity: 0.14, color: tokens.colorBrandForeground1 },
  inner: {
    position: "relative",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    padding: "12px 16px",
    boxSizing: "border-box",
  },
  bars: { display: "flex", gap: "5px" },
  bar: { position: "relative", flex: 1, height: "5px", overflow: "hidden" },
  // 바탕은 채우는 색을 옅게
  track: { position: "absolute", inset: 0, opacity: 0.26, backgroundColor: tokens.colorBrandForeground1 },
  fill: { position: "relative", display: "block", height: "100%", backgroundColor: tokens.colorBrandForeground1 },
  run: {
    // 폭 대신 transform으로 늘린다 (레이아웃을 다시 계산하지 않게)
    transformOrigin: "left",
    animationName: { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } },
    animationTimingFunction: "linear",
    animationFillMode: "forwards",
  },
  top: { display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: "44px", marginRight: "-10px", fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: "tabular-nums" },
  iconBtn: { minWidth: "44px", minHeight: "44px" },
  content: {
    flex: 1,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    // safe center: 글이 카드보다 길면 위에서부터 (그냥 center는 위쪽이 잘려 스크롤로도 볼 수 없다). 모르는 브라우저는 center
    justifyContent: ["center", "safe center"],
    gap: "10px",
    overflowY: "auto",
    // 글이 카드보다 길면 아래 끝을 흐려서 밀어 볼 것이 더 있음을 알린다 (여백만큼만 흐려서 다 들어가는 글은 그대로)
    paddingBottom: "14px",
    maskImage: "linear-gradient(to bottom, #000 calc(100% - 16px), transparent)",
    animationName: { from: { opacity: 0, transform: "translateX(16px)" }, to: { opacity: 1, transform: "none" } },
    animationDuration: tokens.durationGentle,
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: "both",
    "@media (prefers-reduced-motion: reduce)": { animationName: "none" },
  },
  natureRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 12px", fontSize: tokens.fontSizeBase200, lineHeight: "24px", color: tokens.colorNeutralForeground3 },
  nature: { display: "inline-flex", alignItems: "center", gap: "5px", fontWeight: tokens.fontWeightBold },
  coverDate: { fontSize: "17px" },
  coverTitle: { margin: "-6px 0 6px", fontSize: "36px", lineHeight: "46px", fontWeight: tokens.fontWeightBold },
  coverText: { margin: 0, fontSize: "21px", lineHeight: "35px", fontWeight: tokens.fontWeightSemibold },
  title: { margin: 0, fontSize: "22px", lineHeight: "31px", fontWeight: tokens.fontWeightBold, "@media (max-height: 600px)": { fontSize: "20px", lineHeight: "27px" } },
  // 화면이 낮은 휴대폰에서는 한 단계 작게 (되도록 밀지 않고 한 장이 다 보이게)
  body: {
    margin: 0,
    fontSize: "17px",
    lineHeight: "26px",
    "@media (max-height: 740px)": { fontSize: "16px", lineHeight: "25px" },
    "@media (max-height: 600px)": { fontSize: "15px", lineHeight: "22px" },
  },
  // 영어는 같은 내용이 한국어·일본어보다 길어서 카드에 들어가게 한 단계 작게
  titleEn: { fontSize: "20px", lineHeight: "27px" },
  bodyEn: { fontSize: "15px", lineHeight: "22px", "@media (max-height: 740px)": { fontSize: "15px", lineHeight: "22px" } },
  // 일본어는 글자가 넓어 줄 수가 가장 많다. 화면이 낮은 휴대폰에서만 줄인다
  bodyJa: { "@media (max-height: 740px)": { fontSize: "15px", lineHeight: "22px" } },
  why: { paddingLeft: "14px", borderLeft: `5px solid ${tokens.colorBrandStroke2}` },
  whyLabel: { display: "block", fontWeight: tokens.fontWeightBold },
  bottom: { display: "flex", alignItems: "center", minHeight: "48px" },
  moreBtn: { width: "100%", maxWidth: "none", minHeight: "48px", fontSize: "17px" },
  hint: { fontSize: tokens.fontSizeBase300 },
  done: { alignItems: "center", gap: "20px", textAlign: "center" },
  doneText: { margin: 0, maxWidth: "280px", fontSize: "24px", lineHeight: "36px", fontWeight: tokens.fontWeightBold },
  replay: { minHeight: "52px", padding: "0 22px", fontSize: "17px" },
});

type Slide = { kind: "cover" } | { kind: "item"; n: number; item: Briefing["items"][number]; topic?: Topic };

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

interface Props {
  lang: Lang;
  briefing: Briefing;
  topics: Map<string, Topic>;
  dateLabel: string;
  onOpen: (topicId: string) => void;
}

/** 화면에는 안 보이고 화면 읽기 프로그램만 읽는다 */
const SR_ONLY: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

export function BriefingStories({ lang, briefing, topics, dateLabel, onOpen }: Props) {
  const s = useStyles();
  const t = STRINGS[lang];
  const slides: Slide[] = useMemo(
    () => [
      { kind: "cover" },
      ...briefing.items.map((item, i) => ({ kind: "item" as const, n: i + 1, item, topic: topics.get(item.topicId) })),
    ],
    [briefing, topics],
  );

  const [idx, setIdx] = useState(0);
  const [userPaused, setUserPaused] = useState(prefersReducedMotion);
  const [holding, setHolding] = useState(false);
  const [ended, setEnded] = useState(false);
  // 키보드로 카드에 들어와 있는 동안은 넘기지 않는다 (탭으로 생긴 포커스는 제외: 휴대폰에서 탭이 멈춤이 되지 않게)
  const [keyFocus, setKeyFocus] = useState(false);
  const paused = userPaused || holding || ended || keyFocus;

  // 브리핑 날짜가 바뀌면 처음부터
  useEffect(() => {
    setIdx(0);
    setEnded(false);
  }, [briefing.date]);

  const next = useCallback(() => {
    if (ended) return;
    if (idx >= slides.length - 1) setEnded(true);
    else setIdx(idx + 1);
  }, [idx, ended, slides.length]);
  const prev = useCallback(() => {
    // 마지막 안내 장에서는 마지막 소식으로 돌아간다
    if (ended) setEnded(false);
    else setIdx(Math.max(0, idx - 1));
  }, [idx, ended]);

  // ── 탭·꾹 누르기·밀기 ──
  const press = useRef<{ x: number; y: number; t: number; hold: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    const hold = window.setTimeout(() => setHolding(true), 220);
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), hold };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    window.clearTimeout(p.hold);
    if (holding) {
      setHolding(false);
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();
      else prev();
      return;
    }
    if (Math.abs(dy) > 12) return; // 세로 스크롤은 넘김으로 보지 않는다
    const rect = frame.current?.getBoundingClientRect();
    if (rect && e.clientX - rect.left < rect.width / 3) prev();
    else next();
  };
  const onPointerCancel = () => {
    if (press.current) window.clearTimeout(press.current.hold);
    press.current = null;
    setHolding(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") next();
    else if (e.key === "ArrowLeft") prev();
    else if (e.key === " ") {
      e.preventDefault();
      setUserPaused((v) => !v);
    }
  };

  const slide = slides[idx];
  const duration = slide.kind === "cover" ? COVER_MS : ITEM_MS;
  const bg =
    slide.kind === "cover" || ended ? mesh(sg.mesh, ended ? 3 : 0) : mesh(natureColors(slide.topic?.nature ?? "사건", sg.blend), slide.n);
  const NatureIcon = slide.kind === "item" && slide.topic ? NATURE_ICON[slide.topic.nature] : null;

  return (
    <div
      ref={frame}
      className={s.frame}
      role="region"
      aria-roledescription="carousel"
      aria-label={t.storyLabel}
      tabIndex={0}
      onKeyDown={onKey}
      onFocus={(e) => e.target.matches(":focus-visible") && setKeyFocus(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setKeyFocus(false)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* 화면 읽기 프로그램용 이전·다음 (탭·밀기·화살표 키를 못 쓰는 경우). 화면에는 보이지 않고 Tab으로도 들어가지 않는다 */}
      <button type="button" tabIndex={-1} style={SR_ONLY} onClick={prev}>
        {t.storyPrev}
      </button>
      <button type="button" tabIndex={-1} style={SR_ONLY} onClick={next}>
        {t.storyNext}
      </button>
      <div key={`bg-${ended ? "end" : idx}`} className={s.bg} style={{ background: bg }} aria-hidden>
        {slide.kind === "cover" && <ShieldRegular className={s.emblem} />}
      </div>

      <div className={s.inner}>
        {/* 진행 막대 */}
        <div className={s.bars} aria-hidden>
          {slides.map((_, i) => (
            <span key={i} className={s.bar}>
              <span className={s.track} />
              {i < idx || (i === idx && ended) ? (
                <span className={s.fill} style={{ width: "100%" }} />
              ) : i === idx ? (
                <span
                  key={`${briefing.date}-${idx}`}
                  className={mergeClasses(s.fill, s.run)}
                  style={{ animationDuration: `${duration}ms`, animationPlayState: paused ? "paused" : "running" }}
                  onAnimationEnd={next}
                />
              ) : null}
            </span>
          ))}
        </div>

        <div className={s.top}>
          <span>{ended ? "" : slide.kind === "cover" ? t.aiGenerated : `${slide.n} / ${briefing.items.length}`}</span>
          <Button
            appearance="transparent"
            className={s.iconBtn}
            icon={userPaused ? <PlayRegular /> : <PauseRegular />}
            aria-label={userPaused ? t.storyPlay : t.storyPause}
            onClick={() => setUserPaused((v) => !v)}
          />
        </div>

        <div key={`${briefing.date}-${ended ? "end" : idx}`} className={mergeClasses(s.content, ended && s.done)} aria-live={userPaused ? "polite" : "off"}>
          <span className="sr-only" style={SR_ONLY}>
            {t.storyPos(idx + 1, slides.length)}
          </span>
          {ended ? (
            <>
              <p className={s.doneText}>{t.storyDone}</p>
              <Button
                appearance="primary"
                className={s.replay}
                icon={<ArrowClockwiseRegular />}
                onClick={() => {
                  setEnded(false);
                  setIdx(0);
                }}
              >
                {t.storyReplay}
              </Button>
            </>
          ) : slide.kind === "cover" ? (
            <>
              <span className={s.coverDate}>{dateLabel}</span>
              <h1 className={s.coverTitle}>{t.briefingTitle}</h1>
              <p className={s.coverText}>
                <Typewriter text={pendingEn(lang, textOf(lang, briefing.headlineKo, briefing.headlineJa, briefing.headlineEn))} />
              </p>
            </>
          ) : (
            <>
              {slide.topic && (
                <span className={s.natureRow}>
                  <span className={s.nature} style={{ color: NATURE_TEXT[slide.topic.nature] }}>
                    {NatureIcon && <NatureIcon style={{ fontSize: 18 }} aria-hidden />}
                    {tagLabel(lang, slide.topic.nature)}
                  </span>
                  <span>
                    {slide.topic.regions.map((r) => REGION_LABELS[lang][r]).join(" · ")} · {t.sourcesCount(slide.topic.sources.length)}
                  </span>
                </span>
              )}
              <h2 className={mergeClasses(s.title, lang === "en" && s.titleEn)}>{nb(pendingEn(lang, textOf(lang, slide.item.titleKo, slide.item.titleJa, slide.item.titleEn)))}</h2>
              <p className={mergeClasses(s.body, lang === "en" && s.bodyEn, lang === "ja" && s.bodyJa)}>{nb(pendingEn(lang, textOf(lang, slide.item.bodyKo, slide.item.bodyJa, slide.item.bodyEn)))}</p>
              <p className={mergeClasses(s.body, s.why, lang === "en" && s.bodyEn, lang === "ja" && s.bodyJa)}>
                <span className={s.whyLabel}>{t.briefingWhy}</span>
                {nb(pendingEn(lang, textOf(lang, slide.item.whyKo, slide.item.whyJa, slide.item.whyEn)))}
              </p>
            </>
          )}
        </div>

        <div className={s.bottom}>
          {idx === 0 && !ended && <span className={s.hint}>{t.storyHint}</span>}
          {slide.kind === "item" && slide.topic && !ended && (
            <Button
              appearance="primary"
              className={s.moreBtn}
              icon={<ArrowRightRegular />}
              iconPosition="after"
              onClick={() => {
                setUserPaused(true);
                onOpen(slide.topic!.id);
              }}
            >
              {t.briefingMore}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
