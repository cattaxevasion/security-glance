// CSP가 화면이 부르는 외부 주소를 허용하는지 확인한다.
// 어긋나면 브라우저가 요청을 막는데, 화면은 실패를 숨기도록 되어 있어(방문자 수가 그냥 안 보임) 테스트가 아니면 알아채기 어렵다.
//   npm test
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { VISITS_URL } from "../../src/components/visitors";

test("CSP connect-src에 방문자 수 Worker 주소가 있다", async () => {
  const config = await readFile(new URL("../../astro.config.mjs", import.meta.url), "utf8");
  const connect = config.match(/"connect-src ([^"]+)"/)?.[1].split(" ") ?? [];
  if (VISITS_URL) assert.ok(connect.includes(new URL(VISITS_URL).origin), `connect-src에 ${VISITS_URL}이 없다`);
});
