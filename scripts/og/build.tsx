// 토픽 링크 미리보기 이미지 만들기 (화면과 같은 디자인: 파란 상단 띠 + 흰 바탕에 큰 검은 제목 + 스토리 카드의 그림). 사이트 빌드 전에 돈다.
//   npm run og
//   npm run og -- site   사이트 기본 이미지(public/og.png)만 다시 그린다. 디자인을 바꿨을 때 한 번 돌려 커밋한다
// 같은 내용(해시)이면 .og-cache에서 그대로 복사하고 다시 그리지 않는다 (Actions에서는 실행 사이에 캐시로 유지).
import { Resvg } from "@resvg/resvg-js";
import { appendFile, copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import satori from "satori";
import sharp from "sharp";
import type { ReactNode } from "react";
import type { Topic } from "../../shared/types";
import { INK, MUTED, NATURE_TEXT, PAPER, SCENE_TONE, THEME } from "../../src/components/palette";
import { CoverObjects, SCENE, SceneObjects } from "../../src/components/scene";
import { STRINGS, type Lang } from "../../src/i18n";
import { ogHash, ogText, type OgText } from "../../src/share/og";
import { buildTopics } from "../../src/share/topics";

const OUT = "public/og";
const CACHE = ".og-cache";
/** 한 실행에 새로 그리는 최대 수 (한 장 약 0.2초) */
const MAX_DRAW = Number(process.env.OG_MAX_DRAW ?? 150);
const FONTS = "node_modules/@fontsource";
/**
 * 화면과 같은 글꼴 (영문 Instrument Sans, 한글 Asta Sans, 일본어 Murecho + 빠진 한자는 Noto Sans JP). 앞에서부터 글자가 있는 글꼴로 그린다.
 * 여기 없는 기호(물결표·별표 같은 것)는 맨 뒤의 Pretendard가 받는다. satori는 woff2를 읽지 못해 woff를 쓴다.
 */
const SANS = { ko: "I, IX, A, M, N, F", ja: "I, IX, M, N, A, F", en: "I, IX, A, M, N, F" };
/** 그림 배율과 바닥 띠 높이 */
const ART_SCALE = 1.02;
const FLOOR = Math.round(SCENE.floor * ART_SCALE);
/** 스토리 카드와 같은 그림. satori는 svg 안의 컴포넌트를 풀지 못해 글자로 바꿔 이미지로 넣는다 */
function art(objects: ReactNode, rise = 0): { src: string; width: number; height: number } {
  const [w, h] = [SCENE.width, SCENE.height + rise];
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 ${-rise} ${w} ${h}`} width={w * 2} height={h * 2}>
      {objects}
    </svg>,
  );
  return { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, width: w * ART_SCALE, height: h * ART_SCALE };
}

/** 성격 아이콘 (선 그림, 24 기준) */
function Icon({ nature, size }: { nature: Topic["nature"]; size: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (nature) {
    case "사건":
      return (
        <svg {...common}>
          <path d="M12 2.8 4.5 5.6v5.9c0 4.8 3.2 8.6 7.5 9.7 4.3-1.1 7.5-4.9 7.5-9.7V5.6L12 2.8Z" />
          <path d="M12 7.6v5.2" />
          <circle cx="12" cy="15.9" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "취약점 공지":
      return (
        <svg {...common}>
          <rect x="7.5" y="7" width="9" height="12" rx="4.5" />
          <path d="M9.5 7.2a2.5 2.5 0 0 1 5 0M12 11v8M7.5 12H4.5M19.5 12h-3M7.8 16.5 5 18.5M16.2 16.5l2.8 2M8 9 5.5 7M16 9l2.5-2" />
        </svg>
      );
    case "체포·수사":
      return (
        <svg {...common}>
          <path d="m13.5 4.5 6 6M11 7l6 6M14.5 3.5l-6 6 6 6 6-6-6-6ZM11.5 12.5 4 20" />
        </svg>
      );
    case "정책·법규":
      return (
        <svg {...common}>
          <path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z" />
        </svg>
      );
    case "연구·리포트":
      return (
        <svg {...common}>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M14 3l5 5M14 3v5h5M19 8v3" />
          <circle cx="16.5" cy="16.5" r="3" />
          <path d="m18.7 18.7 2.3 2.3" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M4 19h16M6 15l4-4 3 3 5-6" />
        </svg>
      );
  }
}

// ── 제목 줄 나누기 ──
// satori는 한국어를 숫자와 한글 사이(1,118|만)에서 끊고, 일본어는 줄바꿈 허용 문자를 무시해서 직접 줄을 나눈다.
// 글자 폭은 Instrument Sans·Asta Sans 600을 잰 평균으로 어림잡고, 넘칠 때를 대비해 3% 여유를 둔다.
const HIRAGANA = new RegExp(`^[${String.fromCharCode(0x3041)}-${String.fromCharCode(0x309f)}]+$`);
const CLOSING = new RegExp(`^[${String.fromCharCode(0x3001, 0x3002, 0x30fb, 0x300d, 0x300f, 0xff09)}),.]+$`);
const jaWords = new Intl.Segmenter("ja", { granularity: "word" });
const ELLIPSIS = String.fromCharCode(0x2026);
const TITLE_WIDTH = 1060 * 0.97;

/** 글자 하나의 폭 (em) */
function charWidth(ch: string): number {
  if (/\p{Script=Hangul}/u.test(ch)) return 0.86;
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(ch) || ch.charCodeAt(0) >= 0x2014) return 1;
  if (ch === " ") return 0.2;
  if (/[A-Z]/.test(ch)) return 0.7;
  if (/[0-9]/.test(ch)) return 0.6;
  if (/[a-z]/.test(ch)) return 0.53;
  return 0.38;
}
const widthOf = (s: string) => [...s].reduce((a, ch) => a + charWidth(ch), 0);

/** 끊을 수 있는 덩어리: 한국어·영어는 띄어쓰기 단위, 일본어는 단어(조사·문장부호·한 글자 한자는 앞에 붙임) */
function tokens(lang: Lang, title: string): string[] {
  if (lang === "ko" || lang === "en") return title.split(/(?<= )/);
  const out: string[] = [];
  for (const { segment } of jaWords.segment(title)) {
    const prev = out[out.length - 1];
    const glue =
      prev !== undefined &&
      !prev.endsWith(" ") &&
      (HIRAGANA.test(segment) ||
        CLOSING.test(segment) ||
        // 한자 한 글자(性·超·件 같은 접미어·단위)는 앞의 숫자·한자에 붙인다
        (/^\p{Script=Han}$/u.test(segment) && /[\d\p{Script=Han}]$/u.test(prev)));
    if (glue) out[out.length - 1] = prev + segment;
    else out.push(segment);
  }
  return out;
}

function wrap(parts: string[], size: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const part of parts) {
    if (line && widthOf((line + part).trimEnd()) * size > TITLE_WIDTH) {
      lines.push(line.trimEnd());
      line = part.trimStart();
    } else line += part;
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

/** 글자 크기와 줄들: 세 줄 안에 드는 가장 큰 크기, 그래도 넘치면 가장 작은 크기로 세 줄 + 말줄임 */
export function layoutTitle(lang: Lang, title: string): { size: number; lines: string[] } {
  // 영어 제목은 같은 내용이라도 글자 수가 많아 한 단계 더 작은 크기까지
  const sizes = lang === "ko" ? [76, 68, 62, 56] : lang === "en" ? [72, 64, 58, 52, 48] : [72, 64, 58, 52];
  const parts = tokens(lang, title);
  for (const size of sizes) {
    const lines = wrap(parts, size);
    if (lines.length <= 3) return { size, lines };
  }
  const size = sizes[sizes.length - 1];
  const lines = wrap(parts, size).slice(0, 3);
  let last = lines[2];
  while (last && widthOf(last + ELLIPSIS) * size > TITLE_WIDTH) last = [...last].slice(0, -1).join("");
  lines[2] = last.trimEnd() + ELLIPSIS;
  return { size, lines };
}

/** 붙여 쓴 가운뎃점 양옆에 얇은 공백을 넣는다. Instrument Sans의 점이 좁아 "일본·국제"가 붙은 글자처럼 보인다 (화면은 fonts.css가 맡는다) */
const THIN = String.fromCharCode(0x2009);
const spaceDots = (s: string) => s.replace(/(?<=\S)·(?=\S)/g, `${THIN}·${THIN}`);

/** 틀: 위에 상단 띠, 가운데 내용, 아래에 주소와 바닥 띠. 그림은 오른쪽 아래 바닥 위에 선다 */
function Frame(p: { lang: Lang; right?: string; floor: string; picture: ReturnType<typeof art>; children: ReactNode }) {
  const { lang, right, floor, picture, children } = p;
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        display: "flex",
        flexDirection: "column",
        color: INK,
        fontFamily: SANS[lang],
        backgroundColor: PAPER,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          height: 84,
          padding: "0 70px",
          backgroundColor: THEME.header,
          color: THEME.onHeader,
          fontSize: 30,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontWeight: 700 }}>
          <svg width={38} height={38} viewBox="0 0 32 32">
            <path
              d="M16 4.5 6.5 8v6.6c0 5.9 4 10.6 9.5 12.1 5.5-1.5 9.5-6.2 9.5-12.1V8L16 4.5Z"
              fill="none"
              stroke={THEME.onHeader}
              strokeWidth={2.4}
              strokeLinejoin="round"
            />
          </svg>
          Security Glance
        </div>
        {right && <div style={{ display: "flex", marginLeft: "auto" }}>{right}</div>}
      </div>
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: FLOOR, display: "flex", backgroundColor: floor }} />
      <img src={picture.src} width={picture.width} height={picture.height} style={{ position: "absolute", right: 40, bottom: 0 }} />
      {children}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: `0 70px ${FLOOR + 22}px`,
          fontSize: 26,
          color: MUTED,
        }}
      >
        glance.hwaniww.com
      </div>
    </div>
  );
}

function Card({ x }: { x: OgText }) {
  const title = layoutTitle(x.lang, x.title);
  return (
    <Frame lang={x.lang} right={x.date} floor={SCENE_TONE[x.nature].floor} picture={art(<SceneObjects {...x.scene} />)}>
      <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "44px 70px 0", fontSize: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontWeight: 700, color: NATURE_TEXT[x.nature] }}>
          <Icon nature={x.nature} size={32} />
          {x.natureLabel}
        </div>
        <div style={{ display: "flex", color: MUTED }}>{`${x.regions} · ${x.sources}`}</div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 70px" }}>
        {title.lines.map((line, i) => (
          <div
            key={i}
            style={{
              display: "block",
              maxWidth: 1060,
              fontSize: title.size,
              lineHeight: 1.28,
              fontWeight: 700,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {spaceDots(line)}
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** 사이트 기본 이미지: 첫 화면 링크와, 아직 이미지를 못 그린 토픽이 쓴다. 누가 볼지 몰라 세 언어를 다 적는다 */
function SiteCard() {
  return (
    <Frame lang="ko" floor={THEME.header} picture={art(<CoverObjects />, 40)}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 70px" }}>
        <div style={{ display: "flex", fontSize: 62, lineHeight: 1.3, fontWeight: 700 }}>{spaceDots(STRINGS.ko.siteTagline)}</div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 34, color: MUTED, fontFamily: SANS.ja }}>
          {STRINGS.ja.siteTagline}
        </div>
        <div style={{ display: "flex", marginTop: 12, fontSize: 34, color: MUTED }}>{STRINGS.en.siteTagline}</div>
      </div>
    </Frame>
  );
}

async function main() {
  const started = Date.now();
  // 굵은 글자는 화면의 제목처럼 가볍게 (700이라고 이름만 붙인다). Noto는 Murecho 500과 진하기가 같은 600을 쓴다
  const font = async (name: string, pkg: string, subset: string, bold: 500 | 600) =>
    Promise.all(
      ([400, 700] as const).map(async (weight) => ({
        name,
        weight,
        data: await readFile(join(FONTS, pkg, "files", `${pkg}-${subset}-${weight === 700 ? bold : 400}-normal.woff`)),
      })),
    );
  const fonts = [
    ...(await font("I", "instrument-sans", "latin", 600)),
    ...(await font("IX", "instrument-sans", "latin-ext", 600)),
    ...(await font("A", "asta-sans", "korean", 600)),
    ...(await font("M", "murecho", "japanese", 500)),
    ...(await font("N", "noto-sans-jp", "japanese", 600)),
    {
      name: "F",
      weight: 700 as const,
      data: await readFile("node_modules/pretendard-jp/dist/public/static/PretendardJP-SemiBold.otf"),
    },
  ];
  const draw = async (card: ReactNode) => {
    const svg = await satori(card, { width: 1200, height: 630, fonts });
    return new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  };

  if (process.argv[2] === "site") {
    await writeFile("public/og.png", await sharp(await draw(<SiteCard />)).png({ palette: true }).toBuffer());
    console.log("public/og.png");
    return;
  }

  await rm(OUT, { recursive: true, force: true });
  await mkdir(join(OUT, "ko"), { recursive: true });
  await mkdir(join(OUT, "ja"), { recursive: true });
  await mkdir(join(OUT, "en"), { recursive: true });
  await mkdir(CACHE, { recursive: true });

  const used = new Set<string>();
  let drawn = 0;
  let cached = 0;
  let skipped = 0;
  // 최근에 바뀐 토픽부터. 한 실행에 새로 그리는 수에 상한을 둬서 캐시가 비었을 때도 빌드가 길어지지 않게 한다
  // (못 그린 토픽은 공유 페이지가 기본 이미지를 쓰고, 다음 실행에서 이어 그린다)
  // OG_ONLY=id,id 로 일부만 (확인용)
  const only = process.env.OG_ONLY?.split(",");
  const topics = buildTopics()
    .filter((x) => !only || only.includes(x.id))
    .sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated));
  for (const topic of topics) {
    for (const lang of ["ko", "ja", "en"] as Lang[]) {
      // 영어 제목이 아직 없는 토픽은 그리지 않는다 (공유 페이지는 기본 이미지. 채워지면 내용 해시가 바뀌어 새로 그린다)
      if (lang === "en" && !topic.titleEn) continue;
      const x = ogText(lang, topic);
      const hash = ogHash(x);
      const key = `${lang}-${hash}.jpg`;
      used.add(key);
      const dest = join(OUT, lang, `${topic.id}-${hash}.jpg`);
      const hit = join(CACHE, key);
      if (existsSync(hit)) {
        await copyFile(hit, dest);
        cached++;
        continue;
      }
      if (drawn >= MAX_DRAW) {
        skipped++;
        continue;
      }
      const png = await draw(<Card x={x} />);
      await writeFile(hit, await sharp(png).jpeg({ quality: 84, mozjpeg: true }).toBuffer());
      await copyFile(hit, dest);
      drawn++;
    }
  }
  // 지금 토픽에 안 쓰는 캐시는 지운다 (캐시가 끝없이 커지지 않게)
  let pruned = 0;
  for (const f of await readdir(CACHE)) {
    if (!used.has(f)) {
      await rm(join(CACHE, f));
      pruned++;
    }
  }
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `drawn=${drawn}
`);
  console.log(
    `링크 미리보기 이미지: 새로 그림 ${drawn} · 캐시 ${cached} · 다음으로 미룸 ${skipped} · 지운 캐시 ${pruned} (${((Date.now() - started) / 1000).toFixed(1)}초)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
