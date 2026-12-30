// 화면과 링크 미리보기 이미지(scripts/og)가 같이 쓰는 색. Fluent를 부르지 않아서 이미지 생성 스크립트에서도 읽을 수 있다.
import type { Nature } from "../../shared/taxonomy";

/** 강조색 (매트릭스 그린). 검은 바탕 위 글자·선·표시등에만 쓰고, 넓은 면에는 쓰지 않는다 */
export const ACCENT = "#00FF41";
/** 경보: 지금 위험한 것(주목·속보·랜섬웨어 악용·CVSS 9 이상)에만 쓴다. 여기저기 쓰면 정작 중요한 것이 묻힌다 */
export const ALERT = "#FF5C5C";
/** 주의: 곧 해야 하는 것(조치 기한 임박), 확인이 필요한 것(새 글이 끊긴 출처) */
export const WARN = "#FFB020";

/** 보조: 위험도와 상관없는 구분에만 (체포·수사, 위협 그룹, 벤더 글) */
export const VIOLET = "#C4A7FF";

/** 면: 캔버스 → 패널 → 올라온 면 */
export const SURFACE = { canvas: "#050505", panel: "#0A0A0A", raised: "#111611", selected: "#0F1A10" };
/** 선: 패널 테두리 / 패널 안 구분선 */
export const LINE = { panel: "#1F2A1F", inner: "#161B16", strong: "#2F3A2F" };

// 성격별 머리띠 바탕: 모바일 스토리 카드, 상세 패널 머리띠, 링크 미리보기 이미지가 같은 색을 쓴다.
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

/** 성격별 글자·표지 색: 사건은 경보 빨강, 취약점은 주의 노랑, 나머지는 서로 구분되는 밝은 색 */
export const NATURE_TEXT: Record<Nature, string> = {
  사건: ALERT,
  "취약점 공지": WARN,
  "체포·수사": VIOLET,
  "정책·법규": "#7CB7FF",
  "연구·리포트": ACCENT,
  "업계 동향": "#C9D1D9",
};
