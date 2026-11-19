export const STUDY_RATES = [1, 1.25, 1.5, 1.75, 2] as const;
/** 단어 음성 → 예문 사이 쉬는 시간. 11/19 대표님 "0.2초 없애": 0이면 단어가 끝나는 순간 예문을 바로 재생한다. */
export const WORD_SENTENCE_GAP_MS=0;
export type StudyRate = typeof STUDY_RATES[number];
export const studyRateKey = (kind:'word'|'sentence') => `routine.studyAudio.${kind}Rate.v1`;
export function parseStudyRate(value:unknown):StudyRate {
  const number=Number(value);
  return STUDY_RATES.includes(number as StudyRate)?number as StudyRate:1;
}
