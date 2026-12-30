// 요약에 섞이는 기계적인 오류를 모델 없이 찾거나 고친다.
// 2026-12에 저장된 기사 3,972건을 대조해 보니: 한 언어만 금액·건수의 자릿수가 다른 요약 5건, 잘린 CVE 번호 2건,
// 「確認したである」처럼 동사 뒤에 である를 붙인 일본어 문장 약 330개가 있었다.
import type { NewsItem } from "../../shared/types";

const UNIT: Record<string, number> = {
  백: 1e2, 百: 1e2, 천: 1e3, 千: 1e3, 만: 1e4, 万: 1e4, 억: 1e8, 億: 1e8, 조: 1e12, 兆: 1e12,
  thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12,
};

/** 문장 속 1,000 이상의 수를 값으로. 22만 9,026 · 22万9026 · 229,026 · 1.2 million을 같은 방식으로 읽는다 */
export function bigNumbers(text: string): number[] {
  const out: number[] = [];
  const s = text
    .normalize("NFKC")
    .replace(/CVE-\d+-[\d ]+/gi, " ")
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/(\d+(?:\.\d+)?)\s*(thousand|million|billion|trillion)\b/gi, (_, a: string, u: string) => {
      out.push(Number(a) * UNIT[u.toLowerCase()]);
      return " ";
    })
    // 법 조항(702조)은 '조' 단위가 아니다: 조·兆는 뒤에 억이나 화폐 단위가 올 때만 단위로 본다
    .replace(/\d+\s*조(?!\s*(?:\d|원|엔|달러|유로))/g, " ")
    .replace(/(?:\d+(?:\.\d+)?\s*[백百천千만万억億조兆]+\s*)+(?:\d+(?![\d.]*\s*[.\d월일년月日年]))?/g, (m) => {
      let total = 0;
      for (const [, a, units] of m.matchAll(/(\d+(?:\.\d+)?)\s*([백百천千만万억億조兆]*)/g))
        total += [...units].reduce((v, u) => v * UNIT[u], Number(a));
      out.push(total);
      return " ";
    });
  for (const [x] of s.matchAll(/(?<![\w.-])\d+(?:\.\d+)?(?![\w.-]*\d)/g)) {
    const v = Number(x);
    if (!(v >= 1990 && v <= 2035)) out.push(v); // 연도는 suspiciousYear(quality.ts)가 본다
  }
  return out.filter((v) => v >= 1000);
}

/**
 * 한국어 문장에 나온 피해 인원·건수 가운데 가장 큰 값 (2,757만 건 · 1억 2천만 명 · 16,215명분). 없으면 null.
 * 100 미만은 체포된 사람이나 취약점 수일 때가 많아 세지 않는다.
 */
export function affectedCount(texts: string[]): number | null {
  let max = 0;
  for (const text of texts) {
    const s = text.normalize("NFKC").replace(/(\d),(?=\d{3})/g, "$1");
    for (const [, n] of s.matchAll(/((?:\d+(?:\.\d+)?\s*[백천만억]*\s*)+)여?\s*(?:명|건|개?\s*계정)/g)) {
      let total = 0;
      // 1억 2천만: 억·만이 붙은 덩어리마다 값을 구해 더한다
      for (const [, a, units] of n.matchAll(/(\d+(?:\.\d+)?)\s*([백천만억]*)/g))
        total += [...units].reduce((v, u) => v * UNIT[u], Number(a));
      max = Math.max(max, total);
    }
  }
  return max >= 100 ? max : null;
}

/** '약 23만'과 '229,026'처럼 어림한 정도의 차이는 같은 수로 본다 */
const near = (v: number, xs: number[]) => xs.some((w) => Math.abs(v - w) / Math.max(v, w) <= 0.08);

/**
 * 한 언어의 요약만 수가 다른가: 다른 두 언어는 서로 맞는 수가 이 언어에는 없고, 대신 어디에도 없는 수가 있다.
 * 언어마다 담은 내용이 조금씩 달라 한쪽에만 있는 수는 흔하므로, 그것만으로는 오류로 보지 않는다.
 */
export function numbersDisagree(n: Pick<NewsItem, "summaryKo" | "summaryJa" | "summaryEn">): boolean {
  if (!n.summaryKo.length || !n.summaryJa.length || !n.summaryEn.length) return false;
  const v = [n.summaryKo, n.summaryJa, n.summaryEn].map((x) => bigNumbers(x.join(" ")));
  return v.some((mine, i) => {
    const [p, q] = v.filter((_, j) => j !== i);
    return mine.some((x) => !near(x, p) && !near(x, q)) && p.some((x) => near(x, q) && !near(x, mine));
  });
}

const CVE = /CVE-\d{4}-\d{4,}/gi;
export const cvesIn = (text: string): string[] => [...new Set((text.match(CVE) ?? []).map((c) => c.toUpperCase()))];

/**
 * 끝이 잘리거나 벌어진 CVE 번호를 아는 번호로 되돌린다 (CVE-2026-11149, CVE-2026-13928 1).
 * 잘린 경우(앞부분이 같고 하나로 정해질 때)만 고친다: 목록에 없는 번호가 다 틀린 것은 아니다.
 */
export function repairCves(text: string, known: string[]): string {
  return text.replace(/(CVE-\d{4}-\d{3,})(?: (\d{1,2})(?!\d))?/gi, (all, id: string, tail?: string) => {
    const cve = id.toUpperCase();
    if (known.includes(cve)) return all;
    if (tail && known.includes(cve + tail)) return cve + tail;
    const full = known.filter((k) => k.startsWith(cve) && k.length - cve.length <= 2);
    return full.length === 1 ? full[0] + (tail ? ` ${tail}` : "") : all;
  });
}

/**
 * 동사·형용사 뒤에 붙은 である를 뗀다 (確認したである。 → 確認した。). である調로 쓰라는 지시를 모델이 잘못 따른 것.
 * 명사 뒤의 である(狙いである)와 「〜たものである」는 맞는 말이라 그대로 둔다.
 */
export const tidyJa = (s: string): string => s.replace(/((?:[^なか]た|んだ|る|行う|ない))である(?=。|$)/g, "$1");
