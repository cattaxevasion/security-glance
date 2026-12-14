// 글자가 한 자씩 찍히는 터미널 타이핑 효과.
// - 아직 안 찍힌 글자도 투명하게 자리를 차지해서 줄바꿈·높이가 처음부터 끝까지 같다 (화면이 밀리지 않는다)
// - 글자 자체는 처음부터 문서에 다 있어서 화면 낭독기·검색·복사는 전체 문장을 그대로 읽는다
// - 같은 글은 한 번만 찍는다 (다른 화면에 다녀와도 다시 찍지 않음). 'prefers-reduced-motion'이면 바로 다 보여준다
import { makeStyles, tokens } from "@fluentui/react-components";
import { useEffect, useState } from "react";
import { nb } from "./NoBreak";

const useStyles = makeStyles({
  rest: { color: "transparent" },
  // 커서: 폭을 차지하지 않게 0폭 상자에 띄워 그린다 (줄바꿈에 영향 없음)
  cursor: {
    display: "inline-block",
    position: "relative",
    width: 0,
    height: "1em",
    verticalAlign: "-0.12em",
    "::after": {
      content: '""',
      position: "absolute",
      left: "3px",
      top: 0,
      width: "0.5em",
      height: "1em",
      backgroundColor: tokens.colorBrandForeground1,
      animationName: { "0%, 49%": { opacity: 1 }, "50%, 100%": { opacity: 0 } },
      animationDuration: "1s",
      animationIterationCount: "infinite",
      "@media (prefers-reduced-motion: reduce)": { animationName: "none" },
    },
  },
});

const played = new Set<string>();

/** 전체를 찍는 데 걸리는 시간이 이보다 길어지지 않게 글자당 간격을 줄인다 */
const MAX_MS = 2200;
const STEP_MS = 28;

export function Typewriter({ text, delay = 350 }: { text: string; delay?: number }) {
  const s = useStyles();
  // 글자 단위 (이모지·결합 문자가 반쪽으로 잘리지 않게)
  const chars = Array.from(text);
  const skip = () => played.has(text) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [n, setN] = useState(() => (skip() ? chars.length : 0));

  useEffect(() => {
    if (skip()) {
      setN(chars.length);
      return;
    }
    setN(0);
    const step = Math.min(STEP_MS, MAX_MS / Math.max(1, chars.length));
    let timer = 0;
    const start = window.setTimeout(() => {
      const t0 = performance.now();
      // 시간 기준으로 찍어서, 탭이 뒤에 있다가 돌아와도 밀리지 않는다
      timer = window.setInterval(() => {
        const k = Math.min(chars.length, Math.floor((performance.now() - t0) / step) + 1);
        setN(k);
        if (k >= chars.length) {
          played.add(text);
          window.clearInterval(timer);
        }
      }, 16);
    }, delay);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = n >= chars.length;
  return (
    <>
      {done ? nb(text) : chars.slice(0, n).join("")}
      <span className={s.cursor} aria-hidden />
      {!done && <span className={s.rest}>{chars.slice(n).join("")}</span>}
    </>
  );
}
