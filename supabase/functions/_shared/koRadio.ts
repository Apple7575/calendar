// 한국어 라디오(대표님 11/20): 자기계발 주제 새 회차·오늘 뉴스·유튜브 링크 → 하루·소라 두 사람의 한국어 대본.
// Deno 기능을 쓰지 않는다(jest와 scripts/ai-bench/edge.cjs가 그대로 읽는다). 네트워크는 index.ts가 한다.
// 뉴스: 공개 RSS의 제목·짧은 설명·링크만 가져오고, 대본은 AI가 자기 말로 새로 쓴다(기사 문장을 옮기지 않음). 출처는 읽지 않고 '자세히' 목록에만 남긴다.

export const KO_TOPICS: Record<string, { title: string; brief: string }> = {
  habit: { title: "습관·집중·시간 관리", brief: "작은 습관 만들기, 집중하는 법, 하루 시간을 쓰는 법. 바로 해 볼 수 있는 방법 위주." },
  book: { title: "책 한 권 이야기", brief: "자기계발·심리·경제·과학 교양서 한 권의 핵심 생각을 두 사람이 풀어 이야기한다. 책 문장을 길게 인용하지 말고 자기 말로." },
  dev: { title: "개발자로 성장하기", brief: "주니어 개발자의 공부법, 코드 리뷰, 협업, 포트폴리오, 꾸준히 배우는 법." },
  mind: { title: "마음 다루기", brief: "불안·조급함·비교·지침 같은 마음을 다루는 일상적인 방법. 진단·치료처럼 말하지 않는다." },
  money: { title: "돈과 경제 기본기", brief: "예산, 저축, 금리, 물가, 세금, 경제 뉴스 읽는 법 같은 기본기. 특정 종목·코인 추천이나 매수·매도 권유는 절대 하지 않는다." },
  creator: { title: "말하기·유튜버 성장", brief: "말 잘하는 법, 발표, 영상 기획, 꾸준히 올리는 법, 첫 구독자 모으기." },
};
export const KO_TOPIC_IDS = Object.keys(KO_TOPICS);

export const KO_NEWS_CATEGORIES: Record<string, { title: string; feeds: string[] }> = {
  it: {
    title: "IT·AI",
    feeds: [
      "https://www.hankyung.com/feed/it",
      gnews("인공지능 OR AI OR 반도체 OR 스마트폰"),
    ],
  },
  economy: {
    title: "경제·돈",
    feeds: ["https://www.yna.co.kr/rss/economy.xml", gnews("경제 OR 금리 OR 물가")],
  },
  society: {
    title: "사회·생활",
    feeds: ["https://www.yna.co.kr/rss/society.xml", gnews("생활 OR 날씨 OR 교통")],
  },
  world: {
    title: "세계",
    feeds: ["https://www.yna.co.kr/rss/international.xml"],
  },
  work: {
    title: "일하는 방식·트렌드",
    feeds: [gnews("직장인 OR 채용 OR 재택근무 OR 트렌드")],
  },
};
export const KO_NEWS_CATEGORY_IDS = Object.keys(KO_NEWS_CATEGORIES);
function gnews(query: string): string {
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query + " when:1d")}&hl=ko&gl=KR&ceid=KR:ko`;
}

export const KO_NEWS_DAILY = 10;
export const KO_SOURCE_LIMIT = 20000;
export const KO_AVOID_MAX = 40;
export const KO_LINE_LIMIT = 200;
/** 한국어 1분 ≈ 250자(차분한 라디오). 15분 ≈ 3,700자, 5분 ≈ 1,250자. */
export const KO_CHARS: Record<number, number> = { 5: 1250, 15: 3700 };
export const koMinutes = (v: unknown): 5 | 15 => (Number(v) === 5 ? 5 : 15);

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

// ---- 대본 JSON 스키마(strict). enum 글자에 큰따옴표를 넣지 않는다. ----
const LINES = {
  type: "array",
  description: "라디오 대본. 한 항목에 한국어 한 문장만. 두 진행자의 대화.",
  items: {
    type: "object",
    additionalProperties: false,
    properties: {
      speaker: { type: "string", enum: ["하루", "소라"], description: "하루=진행자, 소라=함께하는 진행자" },
      text: { type: "string", description: "한국어 한 문장(. ? ! 하나로 끝남, 80자 이내)" },
    },
    required: ["speaker", "text"],
  },
};
export const KO_SCRIPT_SCHEMA = {
  name: "ko_radio_script",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      title: { type: "string", description: "회차 제목(25자 이내)" },
      summary: { type: "array", description: "회차 핵심 3줄(각 40자 이내)", items: { type: "string" } },
      lines: LINES,
    },
    required: ["title", "summary", "lines"],
  },
};
export const KO_NEWS_SCHEMA = {
  name: "ko_news_script",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      title: { type: "string", description: "회차 제목(25자 이내)" },
      summary: { type: "array", description: "다룬 소식 한 줄씩(각 40자 이내)", items: { type: "string" } },
      lines: LINES,
      used: { type: "array", description: "대본에서 다룬 소식 번호(목록의 [번호])", items: { type: "integer" } },
    },
    required: ["title", "summary", "lines", "used"],
  },
};

const COMMON =
  "너는 한국어 라디오 작가야. 진행자 하루와 소라 두 사람이 이야기하는 대본을 써. " +
  "첫 문장은 하루의 짧은 인사로 시작하고, 마지막은 두 사람의 짧은 마무리 인사로 끝내. " +
  "lines의 한 항목에는 한국어 문장을 정확히 하나만 넣어(두 문장을 합치지 마). 한 문장은 80자 이내. " +
  "말로 듣기 좋은 쉬운 존댓말 구어체로 쓰고, 표·목록·괄호·이모지·영어 약어 남발·URL은 쓰지 마. 숫자는 읽기 쉽게. " +
  "듣는 사람은 혼자 공부하는 직장인 개발자야. ";

export function topicPrompt(topic: string, minutes: 5 | 15, avoid: string[]): { system: string; user: string } {
  const t = KO_TOPICS[topic] ?? KO_TOPICS.habit;
  const chars = KO_CHARS[minutes];
  return {
    system:
      COMMON +
      `주제 영역: ${t.title}. ${t.brief} ` +
      `분량은 공백 포함 약 ${chars}자(약 ${minutes}분). 이 영역 안에서 구체적인 소주제 하나를 골라 깊게 이야기해. ` +
      "이미 들은 회차 목록과 겹치는 소주제·사례·핵심 조언은 피하고 새로운 각도를 골라. " +
      "근거가 불확실한 통계나 실존 인물의 발언을 지어내지 마. 마지막에 오늘 해 볼 작은 행동 하나를 제안해.",
    user: avoid.length ? `이미 들은 회차(겹치지 않게):\n${avoid.map((a) => `- ${a}`).join("\n")}` : "이미 들은 회차: 없음",
  };
}

export type NewsItem = { title: string; description: string; link: string; press: string; pubDate: number; category: string };

export function newsPrompt(kind: "deep" | "headline", items: NewsItem[]): { system: string; user: string } {
  const deep = kind === "deep";
  return {
    system:
      COMMON +
      (deep
        ? `오늘 뉴스 15분(공백 포함 약 ${KO_CHARS[15]}자). 아래 소식 목록에서 가장 중요한 두 가지를 골라 깊게 설명해: 무슨 일이 있었는지, 왜 중요한지, 나 같은 직장인에게 어떤 의미인지. ` +
          "그다음 나머지 중 4~6개는 한두 문장씩 짧게 전해. "
        : `헤드라인 5분(공백 포함 약 ${KO_CHARS[5]}자). 아래 소식 목록에서 중요한 다섯 가지를 골라 각각 두세 문장으로 쉽게 전해. `) +
      "기사 문장을 그대로 옮기지 말고 반드시 너의 말로 새로 요약해. 언론사 이름·기자 이름·URL·출처는 읽지 마. " +
      "목록에 없는 사실을 지어내지 말고, 확실하지 않은 부분은 아직 알려지지 않았다고 말해. " +
      "주식·코인 종목 추천이나 매수·매도 권유는 하지 마. 정치적으로 한쪽 편을 들지 마. " +
      "used에는 대본에서 다룬 소식의 번호만 넣어.",
    user: items.map((it, i) => `[${i + 1}] (${KO_NEWS_CATEGORIES[it.category]?.title ?? it.category}) ${it.title}${it.description ? ` — ${it.description}` : ""}`).join("\n"),
  };
}

export function linkPrompt(title: string, source: string, minutes: 5 | 15): { system: string; user: string } {
  return {
    system:
      COMMON +
      `사용자가 본 영상의 내용을 두 사람이 이야기하는 한국어 라디오로 다시 써. 분량은 공백 포함 약 ${KO_CHARS[minutes]}자(약 ${minutes}분). ` +
      "원문이 어느 언어여도 대본은 한국어. 원문에 없는 사실을 지어내지 마. 핵심 생각을 풀어 설명하고 내 생활에 적용할 점을 짚어 줘.",
    user: `제목: ${title}\n\n원문:\n${source}`,
  };
}

// ---- 입력 검사 ----
export function validAvoid(v: unknown): string[] {
  return (Array.isArray(v) ? v : []).map((x) => clip(x, 120)).filter(Boolean).slice(0, KO_AVOID_MAX);
}
export function validCategories(v: unknown): string[] {
  const list = (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === "string" && KO_NEWS_CATEGORY_IDS.includes(x));
  return list.length ? [...new Set(list)] : [...KO_NEWS_CATEGORY_IDS];
}

// ---- 응답 정리 ----
const END = /([.?!。？！]+["'”’)]*)\s+/g;
/** 한국어 글을 문장마다 나눈다(. ? ! 뒤 띄어쓰기, 줄바꿈). */
export function splitKoSentences(text: string): string[] {
  return text.split(/\n+/).flatMap((part) => part.replace(END, "$1\n").split("\n")).map((s) => s.trim()).filter(Boolean);
}
export type KoScriptLine = { speaker: "하루" | "소라"; text: string };
export type KoScript = { title: string; summary: string[]; lines: KoScriptLine[]; used?: number[] };
/** 모델 응답을 믿을 수 있는 꼴로. 한 줄 = 한 문장, 빈 줄 빼기, 너무 짧으면 실패. */
export function cleanKoScript(raw: unknown, minLines = 6): KoScript | null {
  const r = (raw ?? {}) as { title?: unknown; summary?: unknown; lines?: unknown; used?: unknown };
  const lines: KoScriptLine[] = [];
  for (const item of Array.isArray(r.lines) ? r.lines : []) {
    const x = (item ?? {}) as { speaker?: unknown; text?: unknown };
    const speaker = x.speaker === "소라" ? "소라" : "하루";
    for (const s of splitKoSentences(typeof x.text === "string" ? x.text : "")) lines.push({ speaker, text: s.slice(0, KO_LINE_LIMIT) });
  }
  if (lines.length < minLines) return null;
  const summary = (Array.isArray(r.summary) ? r.summary : []).map((s) => clip(s, 60)).filter(Boolean).slice(0, 8);
  const out: KoScript = { title: clip(r.title, 40) || "새 회차", summary, lines: lines.slice(0, 400) };
  if (Array.isArray(r.used)) out.used = [...new Set(r.used.filter((n): n is number => Number.isInteger(n)))];
  return out;
}

// ---- RSS ----
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
export function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (m, e: string) => {
      if (ENTITIES[e]) return ENTITIES[e];
      if (e.startsWith("#x")) return String.fromCodePoint(parseInt(e.slice(2), 16));
      if (e.startsWith("#")) return String.fromCodePoint(parseInt(e.slice(1), 10));
      return m;
    });
}
const tag = (block: string, name: string) => {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decodeXml(m[1]) : "";
};
const stripTags = (s: string) => decodeXml(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
function pressOf(url: string, block: string): string {
  const src = stripTags(tag(block, "source"));
  if (src) return src.slice(0, 30);
  if (url.includes("yna.co.kr")) return "연합뉴스";
  if (url.includes("hankyung.com")) return "한국경제";
  return "";
}
/** RSS 2.0 글에서 제목·설명·링크·날짜만 뽑는다. 구글 뉴스 제목 끝의 " - 언론사"는 떼어 언론사로. */
export function parseRss(xml: string, category: string, feedUrl = ""): NewsItem[] {
  const out: NewsItem[] = [];
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)) {
    const block = m[0];
    let title = stripTags(tag(block, "title"));
    const link = stripTags(tag(block, "link"));
    if (!title || !/^https:\/\//.test(link)) continue;
    let press = pressOf(feedUrl || link, block);
    if (feedUrl.includes("news.google.com")) {
      const at = title.lastIndexOf(" - ");
      if (at > 0) {
        press = press || title.slice(at + 3);
        title = title.slice(0, at);
      }
    }
    let description = stripTags(tag(block, "description"));
    if (description.startsWith(title)) description = ""; // 구글 뉴스 설명은 제목 반복
    description = description.replace(/^\([^)]*=[^)]*\)\s*[^=]{0,20}=\s*/, ""); // "(서울=연합뉴스) 기자 =" 빼기
    const pubDate = Date.parse(stripTags(tag(block, "pubDate"))) || 0;
    out.push({ title: title.slice(0, 120), description: description.slice(0, 160), link: link.slice(0, 500), press, pubDate, category });
  }
  return out;
}
const titleKey = (t: string) => t.replace(/[\s\p{P}\p{S}]/gu, "").slice(0, 24);
/** 최근 hours 시간 안(날짜 없는 글은 뺌), 비슷한 제목은 하나만, 분야마다 perCategory개, 모두 total개. */
export function pickNews(items: NewsItem[], now: number, { hours = 30, perCategory = 7, total = 30 } = {}): NewsItem[] {
  const seen = new Set<string>(), count: Record<string, number> = {}, out: NewsItem[] = [];
  const fresh = items.filter((it) => it.pubDate > 0 && it.pubDate <= now + 3600e3 && now - it.pubDate <= hours * 3600e3).sort((a, b) => b.pubDate - a.pubDate);
  // 분야를 돌아가며 하나씩 뽑아 한 분야가 다 채우지 않게
  const byCat = new Map<string, NewsItem[]>();
  for (const it of fresh) byCat.set(it.category, [...(byCat.get(it.category) ?? []), it]);
  let more = true;
  while (more && out.length < total) {
    more = false;
    for (const [cat, list] of byCat) {
      while (list.length) {
        const it = list.shift()!;
        const key = titleKey(it.title);
        if (seen.has(key)) continue;
        if ((count[cat] ?? 0) >= perCategory) { list.length = 0; break; }
        seen.add(key); count[cat] = (count[cat] ?? 0) + 1; out.push(it); more = true;
        break;
      }
      if (out.length >= total) break;
    }
  }
  return out;
}
/** used 번호 → 출처 목록(대본에서 다룬 것만, 없으면 앞 5개). */
export function sourcesFor(items: NewsItem[], used: number[] | undefined): { title: string; url: string; press: string }[] {
  const picked = (used ?? []).map((n) => items[n - 1]).filter(Boolean);
  return (picked.length ? picked : items.slice(0, 5)).slice(0, 12).map((it) => ({ title: it.title, url: it.link, press: it.press }));
}

// ---- 한국어 문장 음성 ----
export const KO_TTS_INSTRUCTIONS =
  "차분하고 따뜻한 한국어 라디오 진행자처럼, 표준어로 자연스러운 억양과 또박또박한 발음으로 읽어 주세요. 이것은 두 사람이 나누는 라디오 대화의 한 문장입니다. 본문만 한 번 읽고, 앞말·설명·번역·반복을 덧붙이지 마세요.";
export const KO_TTS_BATCH = 20;
