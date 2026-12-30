// 브리핑 오른쪽 '최근 공격받은 회사'에 올릴 피해 조직 이름 고르기. 모델에 묻지 않고 이미 뽑아 둔 조직 목록과 제목만 본다.
// 조직 목록에는 피해 회사 말고도 조사한 보안업체, 쓰인 제품, 비교로 든 회사가 섞여 있다.
// 공격받지 않은 회사를 올리는 것이 빠뜨리는 것보다 나쁘므로, 제목으로 확인되지 않으면 올리지 않는다.
import type { Topic } from "./types";

type Input = Pick<Topic, "nature" | "digest" | "regions" | "titleKo" | "titleJa" | "titleEn"> & {
  entities: Pick<Topic["entities"], "orgs">;
};

/** 한국어 제목(늘 있다)이 침해·유출을 말하는가 */
const ATTACKED = /침해|침입|해킹|해커|불법 ?접[근속]|부정 ?접[근속]|무단 ?접[근속]|사이버 ?공격|랜섬웨어|유출|탈취/;
/** 공격이 아닌 사고(분실·실수)와, 피해가 아니라 수법·취약점·대책을 다룬 글 */
const NOT_ATTACK = /분실|오발송|설정 오류|경고|피싱|악성코드|제로데이|대책|배상|합의|벌금|과징금|통제 이탈/;

/** 표기 차이를 지우고 비교한다: 전각·대소문자·띄어쓰기·가운뎃점, 괄호 속 약칭, 법인 표시 */
const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s・·]/g, "");
const bare = (org: string) =>
  plain(
    org
      .normalize("NFKC")
      .replace(/\(.*?\)/g, "")
      .replace(/株式会社|,? (?:Inc|Ltd|Corp|LLC|Corporation|Holdings|Communications)\.?$/gi, "")
      // 일본 법인 표시: 제목에는 대개 없다 (イケア・ジャパン → イケア, 日本ピザハット → ピザハット)
      .replace(/[・ ]?(?:ジャパン|Japan)$|^日本(?=[ァ-ヶ])/g, ""),
  );

/** 공격받은 조직의 이름 (원문 표기). 확실하지 않으면 undefined */
export function victimOf(t: Input): string | undefined {
  // 본문을 못 읽은 글(weak)도 받는다: 어차피 제목으로만 확인한다
  if (t.nature !== "사건" || t.digest) return undefined;
  if (!ATTACKED.test(t.titleKo) || NOT_ATTACK.test(t.titleKo)) return undefined;
  const titles = plain([t.titleKo, t.titleJa, t.titleEn].join("|"));
  // 기사에 가장 많이 나온 조직이 맨 앞에 온다. 일본 기사는 '운영 회사 → 서비스 이름' 순서가 많아 두 번째까지 본다
  // (예: サードウェーブ → ドスパラ). 해외 기사의 두 번째는 피해 회사의 고객이나 쓰인 제품인 때가 많다
  return t.entities.orgs.slice(0, t.regions.includes("JP") ? 2 : 1).find((org) => {
    const name = bare(org);
    return name.length > 1 && titles.includes(name);
  });
}
