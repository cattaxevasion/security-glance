// 터미널(다크 SOC) 테마: 검은 바탕 + 초록 강조 + 경보 빨강, 라벨·숫자는 고정폭 글꼴.
// 화면은 늘 어둡다 (밝은 모드 없음). Fluent 토큰을 덮어써서 모든 컴포넌트가 같은 색·모서리·선을 쓴다.
import { createDarkTheme, type BrandVariants, type Theme } from "@fluentui/react-components";

/** 강조색 (매트릭스 그린). 검은 바탕 위 글자·선·표시등에만 쓰고, 넓은 면에는 쓰지 않는다 */
export const ACCENT = "#00FF41";
/** 경보 (사건·기한 지남) */
export const ALERT = "#FF5C5C";
/** 주의 (기한 임박·주목) */
export const WARN = "#FFB020";

/** 면: 캔버스 → 패널 → 올라온 면 */
export const SURFACE = { canvas: "#050505", panel: "#0A0A0A", raised: "#111611", selected: "#0F1A10" };
/** 선: 패널 테두리 / 패널 안 구분선 */
export const LINE = { panel: "#1F2A1F", inner: "#161B16", strong: "#2F3A2F" };

const brand: BrandVariants = {
  10: "#010402",
  20: "#04160A",
  30: "#06240F",
  40: "#083314",
  50: "#0A431A",
  60: "#0C5420",
  70: "#0E6526",
  80: "#10782C",
  90: "#128B32",
  100: "#14A038",
  110: "#17B53F",
  120: "#1ACC46",
  130: ACCENT,
  140: "#5CFF7F",
  150: "#8FFFA6",
  160: "#C2FFCD",
};

/**
 * 고정폭 글꼴. 영문·숫자는 JetBrains Mono, 한글·일본어는 본문과 같은 IBM Plex Sans로 받는다.
 * 일본어 화면은 JP를 먼저 둔다 (KR을 먼저 두면 한자·기호 일부가 한국어 글꼴 모양으로 그려진다).
 */
const monoStack = (cjk: "KR" | "JP") =>
  `"JetBrains Mono", "IBM Plex Sans ${cjk}", "IBM Plex Sans ${cjk === "KR" ? "JP" : "KR"}", ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

const border = `0 0 0 1px ${LINE.panel}`;
const floating = `0 0 0 1px ${LINE.strong}, 0 12px 32px rgba(0, 0, 0, 0.8)`;

export function makeTheme(fontFamilyBase: string, cjk: "KR" | "JP"): Theme {
  const MONO_STACK = monoStack(cjk);
  return {
    ...createDarkTheme(brand),
    fontFamilyBase,
    fontFamilyMonospace: MONO_STACK,
    fontFamilyNumeric: MONO_STACK,
    // 면
    colorNeutralBackground1: SURFACE.panel,
    colorNeutralBackground1Hover: SURFACE.raised,
    colorNeutralBackground1Pressed: SURFACE.selected,
    colorNeutralBackground1Selected: SURFACE.selected,
    colorNeutralBackground2: "#0D0D0D",
    colorNeutralBackground2Hover: SURFACE.raised,
    colorNeutralBackground3: SURFACE.canvas,
    colorNeutralBackground3Hover: SURFACE.raised,
    colorNeutralBackground4: "#030303",
    colorNeutralBackground5: "#000000",
    colorNeutralBackground6: "#141414",
    colorSubtleBackgroundHover: SURFACE.raised,
    colorSubtleBackgroundPressed: SURFACE.selected,
    colorSubtleBackgroundSelected: SURFACE.selected,
    // 글자 (모두 패널 바탕에서 4.5:1 이상)
    colorNeutralForeground1: "#E0E0E0",
    colorNeutralForeground1Hover: "#FFFFFF",
    colorNeutralForeground2: "#C9D1D9",
    colorNeutralForeground2Hover: "#FFFFFF",
    colorNeutralForeground3: "#9CA3AF",
    colorNeutralForeground4: "#8B949E",
    // 선
    colorNeutralStroke1: LINE.strong,
    colorNeutralStroke1Hover: "#3F4F3F",
    colorNeutralStroke2: LINE.panel,
    colorNeutralStroke3: LINE.inner,
    colorNeutralStrokeAccessible: "#8B949E",
    // 강조
    colorBrandForeground1: ACCENT,
    colorBrandForeground2: ACCENT,
    colorBrandForegroundLink: ACCENT,
    colorBrandForegroundLinkHover: "#8FFFA6",
    colorBrandForegroundLinkPressed: "#5CFF7F",
    colorBrandBackground2: SURFACE.selected,
    colorBrandStroke1: ACCENT,
    colorBrandStroke2: "#2F4A30",
    colorCompoundBrandForeground1: ACCENT,
    colorCompoundBrandForeground1Hover: "#5CFF7F",
    colorCompoundBrandStroke: ACCENT,
    colorCompoundBrandStrokeHover: "#5CFF7F",
    colorNeutralForeground2BrandSelected: ACCENT,
    colorNeutralForeground2BrandHover: ACCENT,
    colorNeutralForeground3BrandSelected: ACCENT,
    colorStrokeFocus2: ACCENT,
    // 모서리는 작게, 그림자 대신 1px 선
    borderRadiusSmall: "2px",
    borderRadiusMedium: "4px",
    borderRadiusLarge: "4px",
    borderRadiusXLarge: "6px",
    shadow2: border,
    shadow4: border,
    shadow8: border,
    shadow16: floating,
    shadow28: floating,
    shadow64: floating,
  };
}
