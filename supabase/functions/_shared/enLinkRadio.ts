// 영어 링크 라디오(대표님 11/20 #2E43M): 유튜브 영상 내용 → 하루·소라의 영어 라디오 대화(B2~C1) + 문장마다 한국어 해석.
// ai-helper의 radio_script·radio_ko·radio_tts가 lang:'en'일 때 쓴다. lang이 없으면(옛 앱) 일본어 그대로.
// 순수 함수·상수만 둔다(Node 시험대 scripts/ai-bench/edge.cjs에서도 그대로 읽는다).

/** 영어 라디오는 1분에 9문장쯤. 길이 선택은 일본어와 같다(3·6·10분). */
export const EN_LINES_PER_MINUTE = 9;
/** 영어 문장은 글자 수가 많다(22단어 ≈ 130~180자). 문장 중간에서 잘리지 않게 일본어(200자)보다 넉넉히. */
export const EN_TTS_TEXT_LIMIT = 300;
export const EN_TTS_INSTRUCTIONS =
  "Read this as a calm, friendly English radio host, in clear standard American English with natural intonation, for upper-intermediate learners of English. " +
  "This is one line from a conversation between two radio hosts. Read only the given text, exactly once. Do not add any introduction, explanation, translation, or repetition.";
export const EN_KO_SYSTEM = "영어 라디오 대본 문장들을 자연스러운 한국어로 옮겨. 입력과 같은 순서, 같은 개수로. 설명은 붙이지 마.";

// OpenAI strict 스키마: enum 문자열에 큰따옴표를 넣지 않는다.
export const EN_SCRIPT_SCHEMA = {
  name: "radio_script_en",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      titleKo: { type: "string", description: "에피소드 한국어 제목(20자 이내)" },
      titleEn: { type: "string", description: "에피소드 영어 제목(8단어 이내)" },
      summary: { type: "array", description: "영상 핵심 3줄(한국어, 각 40자 이내)", items: { type: "string" } },
      lines: {
        type: "array",
        description: "라디오 대본. 한 항목에 영어 한 문장만. 두 진행자의 대화.",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            speaker: { type: "string", enum: ["하루", "소라"], description: "하루=진행자(Haru), 소라=게스트(Sora)" },
            en: { type: "string", description: "영어 한 문장(. ! ? 하나로 끝남)" },
            ko: { type: "string", description: "자연스러운 한국어 해석" },
          },
          required: ["speaker", "en", "ko"],
        },
      },
      words: {
        type: "array",
        description: "듣기 전에 알면 좋은 B2~C1 수준 단어·표현 5~8개(대본에 나온 철자 그대로)",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            word: { type: "string", description: "대본에 나온 표기 그대로(고유명사 제외)" },
            meaning: { type: "string", description: "짧은 한국어 뜻" },
          },
          required: ["word", "meaning"],
        },
      },
    },
    required: ["titleKo", "titleEn", "summary", "lines", "words"],
  },
};

export function enLinkPrompt(title: string, source: string, minutes: number): { system: string; user: string } {
  const lines = minutes * EN_LINES_PER_MINUTE;
  return {
    system:
      "너는 영어 학습 라디오 작가야. 사용자가 본 영상의 내용을 CEFR B2~C1 수준 영어 라디오 대본으로 다시 써. " +
      "진행자 하루(Haru)와 게스트 소라(Sora)가 영상 내용을 자연스럽게 이야기하는 대화로 쓰고, 첫 문장은 하루의 짧은 인사로 시작해. " +
      `대본은 약 ${lines}문장. lines의 한 항목에는 영어 문장을 정확히 하나만 넣어(. ! ? 하나로 끝남, 두 문장을 합치지 마). ` +
      "어휘와 문법은 B2~C1 수준: 너무 쉬운 말만 쓰지 말고, 드문 전문 용어나 C2 표현은 쉬운 말로 풀어. 원어민 라디오처럼 자연스러운 구어체로. 한 문장은 22단어 이내로. " +
      "원문에 없는 사실을 지어내지 마. 원문이 어느 언어여도 대본(en·titleEn)은 영어, ko·summary·titleKo·단어 뜻은 한국어.",
    user: `제목: ${title}\n\n원문:\n${source}`,
  };
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/**
 * 앱이 일본어 링크 라디오와 같은 꼴로 읽게 바꾼다: 원문 문장은 ja 칸(긴 라디오 플레이어의 원문 칸), 영어 제목은 titleJa 칸, 단어 읽기는 비움.
 * 문장이 하나도 없으면 null(부르는 쪽이 502).
 */
export function enLinkScript(raw: unknown): Record<string, unknown> | null {
  const r = (raw ?? {}) as { titleKo?: unknown; titleEn?: unknown; summary?: unknown; lines?: unknown; words?: unknown };
  const lines = (Array.isArray(r.lines) ? r.lines : []).map((item) => {
    const x = (item ?? {}) as { speaker?: unknown; en?: unknown; ko?: unknown };
    return { speaker: x.speaker === "소라" ? "소라" : "하루", ja: str(x.en, EN_TTS_TEXT_LIMIT), ko: str(x.ko, 300) };
  }).filter((l) => l.ja);
  if (!lines.length) return null;
  const words = (Array.isArray(r.words) ? r.words : []).map((w) => {
    const x = (w ?? {}) as { word?: unknown; meaning?: unknown };
    return { word: str(x.word, 40), reading: "", meaning: str(x.meaning, 60) };
  }).filter((w) => w.word && w.meaning);
  return { lang: "en", titleKo: str(r.titleKo, 40), titleJa: str(r.titleEn, 80), summary: Array.isArray(r.summary) ? r.summary : [], lines, words };
}
