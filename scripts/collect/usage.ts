// API 사용량 기록. 응답의 usage를 작업별로 모아 실행 끝에 요금 어림과 함께 남긴다 (data/usage.json, 90일).
// SDK가 아니라 fetch에서 읽는다: 출력이 잘려 JSON 읽기에 실패한 호출도 요금은 나가는데, SDK는 그때 usage 없이 예외만 던진다.

/** 100만 토큰당 달러 (2026-12). 모델을 바꾸면 여기도 고친다. 없는 모델은 토큰만 센다 */
const PRICES: { prefix: string; in: number; out: number; read: number }[] = [
  { prefix: "claude-haiku-5-5", in: 0.1, out: 0.5, read: 0.01 },
  { prefix: "claude-sonnet-5-5", in: 2, out: 10, read: 0.1 },
];
/** Haiku 5.5는 프롬프트가 10만 토큰을 넘으면 단가가 5배다 */
const LONG_PROMPT = 100_000;
const CACHE_WRITE = 1.25;

export interface Usage {
  calls: number;
  /** 캐시를 뺀 입력 토큰 */
  input: number;
  cacheWrite: number;
  cacheRead: number;
  /** 출력 토큰 (생각 토큰 포함) */
  output: number;
  usd: number;
}
/** 날짜(일본 시간) → "작업 (모델)" → 사용량 */
export type UsageLog = Record<string, Record<string, Usage>>;

interface ApiUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

const zero = (): Usage => ({ calls: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, usd: 0 });
const plus = (a: Usage, b: Usage): Usage => ({
  calls: a.calls + b.calls,
  input: a.input + b.input,
  cacheWrite: a.cacheWrite + b.cacheWrite,
  cacheRead: a.cacheRead + b.cacheRead,
  output: a.output + b.output,
  usd: Math.round((a.usd + b.usd) * 1e6) / 1e6,
});

export function toUsage(model: string, u: ApiUsage): Usage {
  const input = u.input_tokens ?? 0;
  const cacheWrite = u.cache_creation_input_tokens ?? 0;
  const cacheRead = u.cache_read_input_tokens ?? 0;
  const output = u.output_tokens ?? 0;
  const p = PRICES.find((x) => model.startsWith(x.prefix));
  const long = model.startsWith("claude-haiku-5-5") && input + cacheWrite + cacheRead > LONG_PROMPT ? 5 : 1;
  const usd = p ? ((input * p.in + cacheWrite * p.in * CACHE_WRITE + cacheRead * p.read + output * p.out) * long) / 1e6 : 0;
  return { calls: 1, input, cacheWrite, cacheRead, output, usd };
}

let session: Record<string, Usage> = {};

/** 응답을 그대로 넘기면서 usage만 적어 두는 fetch */
export const meteredFetch =
  (label: string): typeof fetch =>
  async (url, init) => {
    const res = await fetch(url, init);
    if (res.ok) {
      try {
        const body = (await res.clone().json()) as { model?: string; usage?: ApiUsage };
        if (body.model && body.usage) {
          const key = `${label} (${body.model})`;
          session[key] = plus(session[key] ?? zero(), toUsage(body.model, body.usage));
        }
      } catch {
        // 기록을 못 해도 수집은 계속한다
      }
    }
    return res;
  };

export const total = (x: Record<string, Usage>): Usage => Object.values(x).reduce(plus, zero());

/** 이번 실행의 사용량을 그날 기록에 더하고 비운다. 90일이 지난 날은 뺀다 */
export function flushUsage(log: UsageLog, day: string): { log: UsageLog; run: Record<string, Usage> } {
  const run = session;
  session = {};
  const cutoff = new Date(Date.parse(day) - 90 * 86400_000).toISOString().slice(0, 10);
  const out: UsageLog = Object.fromEntries(Object.entries(log).filter(([d]) => d >= cutoff));
  if (Object.keys(run).length) {
    const today = { ...out[day] };
    for (const [k, u] of Object.entries(run)) today[k] = plus(today[k] ?? zero(), u);
    out[day] = today;
  }
  return { log: out, run };
}
