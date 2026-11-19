// BL-44: Japanese topics get Japanese feedback with a short Korean line under each; Korean topics are unchanged.
import {FEEDBACK_MAX,JA_STYLE,KO_FIELDS,KO_STYLE,feedbackSchema,languageStyle,validFeedback} from '../../supabase/functions/_shared/speakingFeedback';
const fs=require('fs'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../../supabase/functions/speaking-coach/index.ts'),'utf8') as string;

const ko={good:'좋아요.',missed:'이유가 없어요.',followUp:'왜요?',relevant:true,repetitive:false};
const ja={good:'週末の出来事を話せました。',missed:'理由を一つ足すといいです。',followUp:'そのとき、どう感じましたか？',goodKo:'주말 일을 말했어요.',missedKo:'이유를 하나 더 말하면 좋아요.',followUpKo:'그때 어떤 기분이었나요?',relevant:true,repetitive:false};

describe('the schema',()=>{
 test('Korean topics ask for exactly the five fields they always had',()=>{
  const s=feedbackSchema('ko-KR');
  expect(Object.keys(s.properties)).toEqual(['good','missed','followUp','relevant','repetitive']);
  expect(s.required).toEqual(Object.keys(s.properties));
  expect(feedbackSchema(undefined)).toEqual(s);
 });
 test('Japanese topics add the three Korean lines, all required (strict mode needs every key in required)',()=>{
  const s=feedbackSchema('ja-JP');
  expect(Object.keys(s.properties)).toEqual(['good','missed','followUp','relevant','repetitive','goodKo','missedKo','followUpKo']);
  expect(s.required).toEqual(Object.keys(s.properties));
  expect(s.additionalProperties).toBe(false);
 });
});

describe('the style',()=>{
 test('Korean keeps the old sentence; Japanese asks for Japanese lines and Korean lines that add nothing',()=>{
  expect(languageStyle('ko-KR')).toBe(KO_STYLE);
  expect(KO_STYLE).toBe(' Write in polite Korean.');
  expect(languageStyle('ja-JP')).toBe(JA_STYLE);
  expect(JA_STYLE).toMatch(/good, missed and followUp in natural, polite Japanese/);
  expect(JA_STYLE).toMatch(/no Korean in them/);
  expect(JA_STYLE).toMatch(/goodKo, missedKo and followUpKo/);
  expect(JA_STYLE).toMatch(/add nothing that the Japanese line does not say/);
 });
});

describe('checking the reply',()=>{
 test('a Korean reply is checked as before; extra Korean lines are not needed',()=>{
  expect(validFeedback(ko,'ko-KR')).toBe(true);
  expect(validFeedback({...ko,good:''},'ko-KR')).toBe(false);
  expect(validFeedback({...ko,relevant:'yes'},'ko-KR')).toBe(false);
 });
 test('a Japanese reply needs all three Korean lines, within their length',()=>{
  expect(validFeedback(ja,'ja-JP')).toBe(true);
  for(const k of KO_FIELDS){
   expect(validFeedback({...ja,[k]:undefined},'ja-JP')).toBe(false);
   expect(validFeedback({...ja,[k]:'  '},'ja-JP')).toBe(false);
   expect(validFeedback({...ja,[k]:'가'.repeat(FEEDBACK_MAX[k]+1)},'ja-JP')).toBe(false);
  }
 });
});

describe('the server function uses it',()=>{
 test('schema, style and check all follow the topic language',()=>{
  expect(source).toContain("from '../_shared/speakingFeedback.ts'");
  expect(source).toContain('feedbackSchemaFor(input.language,input.v)');
  expect(source).toContain('languageStyle(input.language)');
  expect(source).toContain('validFeedback(out,input.language)');
 });
 test('the shared rules no longer force Korean, so the Japanese style is not contradicted',()=>{
  const rules=source.match(/const RULES='([^']*)'/)![1];
  expect(rules).not.toMatch(/Write in polite Korean/);
  expect(source).not.toMatch(/Write your reply in Korean/);
 });
});

describe('room for the longer Japanese reply (Sophie·Leo review)',()=>{
 const {maxCompletionTokens}=require('../../supabase/functions/_shared/speakingFeedback');
 test('Japanese gets 2500 output tokens, Korean keeps 1500, and the server uses it',()=>{
  expect(maxCompletionTokens('ja-JP')).toBe(2500);
  expect(maxCompletionTokens('ko-KR')).toBe(1500);
  expect(maxCompletionTokens(undefined)).toBe(1500);
  expect(source).toContain('tokenCap(mode,input.language,input.v,wantsRuby(input))');expect(source).toContain('max_completion_tokens:');
 });
});
