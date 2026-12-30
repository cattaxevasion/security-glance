// 페이지 공통 틀: 제목, 명령 줄, 표 스타일
import { Title2, makeStyles, tokens } from "@fluentui/react-components";
import type { ReactNode } from "react";
import { PAGE_WIDTH } from "./theme";

export const usePageStyles = makeStyles({
  page: {
    boxSizing: "border-box",
    padding: "24px 16px 40px",
    "@media (min-width: 641px)": { padding: "28px 32px 48px" },
    // 모든 화면이 같은 폭: 메뉴를 옮겨 다녀도 양 끝이 들쭉날쭉하지 않게 (긴 글은 각 목록에서 따로 줄인다)
    maxWidth: PAGE_WIDTH,
    margin: "0 auto",
  },
  /** 목록: 상자 없이 위쪽 굵은 선으로 시작을 알린다 */
  listSurface: { borderTop: `3px solid ${tokens.colorBrandStroke2}` },
  titleRow: { display: "flex", alignItems: "baseline", gap: "12px", marginBottom: "4px" },
  title: {
    margin: 0,
    fontSize: "clamp(28px, 3.4vw, 38px)",
    lineHeight: 1.3,
    fontWeight: tokens.fontWeightBold,
  },
  desc: { maxWidth: "760px", marginTop: "4px", display: "block", fontSize: "17px", lineHeight: "28px" },
  command: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    marginTop: "12px",
    paddingBottom: "4px",
  },
  // Fluent 버튼의 최소 폭(96px)을 풀어 휴대폰에서도 한 줄에 들어가게
  commandGroup: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px", "& .fui-Button": { minWidth: "40px", paddingLeft: "8px", paddingRight: "8px" } },
  count: {
    color: tokens.colorNeutralForeground3,
    paddingLeft: "4px",
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  },
  // 휴대폰에서만 쓰는 검색칸이라 손가락으로 누르기 좋은 높이로
  pageSearch: { width: "100%", maxWidth: "none", minHeight: "44px", marginTop: "12px" },
  filters: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", margin: "10px 0 16px" },
  tableWrap: {
    overflowX: "auto",
    borderTop: `3px solid ${tokens.colorBrandStroke2}`,
    "& .fui-TableHeaderCell": { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightBold },
  },
  row: {
    cursor: "pointer",
    ":focus-visible": { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: "-2px" },
  },
  muted: { color: tokens.colorNeutralForeground3 },
  nowrap: { whiteSpace: "nowrap" },
  /** CVE 번호: 줄 중간에서 끊지 않고 숫자 폭을 맞춘다 */
  cveId: { whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" },
  clamp1: {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  empty: {
    padding: "56px 16px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    alignItems: "center",
    color: tokens.colorNeutralForeground3,
  },
  more: { display: "flex", justifyContent: "center", padding: "16px 0" },
  footer: { display: "block", marginTop: "24px", color: tokens.colorNeutralForeground3, maxWidth: "760px" },
});

export function PageTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const s = usePageStyles();
  return (
    <div className={s.titleRow}>
      <Title2 as="h1" className={s.title}>
        {children}
      </Title2>
      {aside}
    </div>
  );
}
