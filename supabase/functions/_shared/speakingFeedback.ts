// BL-44 (lead's decision, 11/8: "둘 다"): Japanese topics get their feedback in Japanese, each line with a short Korean
// explanation under it (goodKo·missedKo·followUpKo). Korean topics stay exactly as they were.
// The answer is still given in Japanese; the Korean is there so the lead is never stuck on a line they cannot follow.
// No Deno features: speaking-coach/index.ts, jest (src/__tests__/speakingFeedbackJa.test.ts) and scripts/ai-bench read it.

export const FEEDBACK_MAX={good:400,missed:400,followUp:150,goodKo:200,missedKo:200,followUpKo:150} as const;
export const KO_FIELDS=['goodKo','missedKo','followUpKo'] as const;
export type KoField=typeof KO_FIELDS[number];

const isJa=(language:unknown)=>language==='ja-JP';
const str={type:'string'};

/** Strict JSON schema for mode 'feedback'. Japanese adds the three Korean lines, all required (strict mode). */
export function feedbackSchema(language?:unknown){
 const base={good:str,missed:str,followUp:str,relevant:{type:'boolean'},repetitive:{type:'boolean'}};
 const properties=isJa(language)?{...base,goodKo:str,missedKo:str,followUpKo:str}:base;
 return {type:'object',additionalProperties:false,properties,required:Object.keys(properties)};
}

/** Which language the replies are written in. Korean topics keep the old sentence word for word. */
export const KO_STYLE=' Write in polite Korean.';
export const JA_STYLE=' The speaker is a Korean learner of Japanese and answers in Japanese. Evaluate the Japanese they said: natural wording and clear meaning. Short answers are fine.'
 +' Write good, missed and followUp in natural, polite Japanese that a learner can read, with no Korean in them.'
 +' Then goodKo, missedKo and followUpKo: the same meaning as good, missed and followUp, each in one short polite Korean sentence, for a learner who may not follow the Japanese.'
 +' The Korean lines only explain the Japanese: add nothing that the Japanese line does not say.';
/**
 * Idea #15 (English interview follow-ups): the lead answers an interviewer's question about a résumé line in English.
 * The coaching stays in Korean so it is easy to act on; the follow-up is the interviewer's next question, so it is English
 * and is answered in English. Same fields as Korean, so the app and the schema do not change.
 */
export const EN_STYLE=' The speaker is preparing for job interviews in the US or Australia and answers in English, about a line from their own résumé.'
 +' Judge it as a hiring interviewer would: a direct answer, what they did personally, and concrete evidence for any claim. Grammar slips matter only when they blur the meaning.'
 +' Write good and missed in polite Korean. Write followUp in English, as the interviewer\'s next question, with no Korean in it.'
 +' followUp is one question of at most 120 characters.'; // the reply check allows 150 (Sophie review: two English sentences pass 150 easily)
export const languageStyle=(language?:unknown)=>isJa(language)?JA_STYLE:language==='en-US'?EN_STYLE:KO_STYLE;

const text=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
/** The reply to mode 'feedback' has every field the schema asked for, within its length. */
export function validFeedback(out:any,language?:unknown){
 if(typeof out?.relevant!=='boolean'||typeof out?.repetitive!=='boolean')return false;
 if(!text(out.good,FEEDBACK_MAX.good)||!text(out.missed,FEEDBACK_MAX.missed)||!text(out.followUp,FEEDBACK_MAX.followUp))return false;
 return !isJa(language)||KO_FIELDS.every(k=>text(out[k],FEEDBACK_MAX[k]));
}

/**
 * Output token cap (reasoning included). Japanese writes six lines instead of three, so it gets more room: a cut reply
 * ends with finish_reason 'length' and the lead gets no feedback (Sophie·Leo review). Only the tokens used are billed.
 * The 12 runs on 11/8 all finished inside 1500; this is headroom, not a measured need.
 */
export const maxCompletionTokens=(language?:unknown)=>isJa(language)?2500:1500;
