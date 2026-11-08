// BL-33 ④ (build 56): the speech test bench. Same sentence, v2 and v1, letter error rate. Numbers only, no server.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {BENCH_CONDITIONS,BENCH_SCRIPTS,benchLines,benchNormalize,cer,editDistance,loadBench,MAX_RESULTS,saveBench,type BenchResult} from '../lib/speechBench';
import {speechHints} from '../lib/speechOptions';

describe('letter error rate',()=>{
 test('spaces, punctuation and case do not count',()=>{
  expect(benchNormalize('안녕, 하세요! AI.')).toBe('안녕하세요ai');
  expect(benchNormalize('週末は、公園を。')).toBe('週末は公園を');
  expect(cer('오늘은 단어를 복습했어요.','오늘은단어를 복습했어요')).toBe(0);
 });
 test('substitutions, drops and additions each count one',()=>{
  expect(editDistance('abc','abc')).toBe(0);
  expect(editDistance('abc','abd')).toBe(1);
  expect(editDistance('abc','ab')).toBe(1);
  expect(editDistance('abc','abcd')).toBe(1);
  expect(editDistance('','abc')).toBe(3);
  expect(cer('공부 계획','공부 개획')).toBeCloseTo(0.25);
 });
 test('nothing heard is 100%, and wild extra words can pass 100%',()=>{
  expect(cer('공부','')).toBe(1);
  expect(cer('공부','완전히 다른 긴 문장')).toBeGreaterThan(1);
  expect(cer('','')).toBe(0);
 });
});

describe('the sentences',()=>{
 test('hints come from the question only, never from the sentence read (or v2 would look better than it is)',()=>{
  for(const s of BENCH_SCRIPTS){
   const hints=speechHints(s.question);
   expect(hints.length).toBeGreaterThan(0);
   const sentence=benchNormalize(s.text);
   expect(hints.filter(h=>sentence.includes(benchNormalize(h))).length).toBeLessThan(hints.length);
  }
 });
 test('no digits to read (a number written as a figure would count as wrong for both settings)',()=>{
  for(const s of BENCH_SCRIPTS)expect(s.text).not.toMatch(/[0-9０-９]/);
 });
 test('one Korean and one Japanese, four conditions',()=>{
  expect(BENCH_SCRIPTS.map(s=>s.lang)).toEqual(['ko-KR','ja-JP']);
  expect(BENCH_CONDITIONS).toHaveLength(4);
 });
});

describe('results on this device',()=>{
 const result=(over:Partial<BenchResult>={}):BenchResult=>({at:'2026-11-14T10:00:00.000Z',profile:'v2',condition:'quiet-far',scriptId:'ko-day',cer:0.1,refChars:100,heardChars:98,restarts:0,gapsMs:[],...over});
 beforeEach(()=>AsyncStorage.clear());
 test('keeps the last results only and drops broken ones',async()=>{
  for(let i=0;i<MAX_RESULTS+3;i++)await saveBench(result({heardChars:i}));
  const list=await loadBench();
  expect(list).toHaveLength(MAX_RESULTS);expect(list[0].heardChars).toBe(3);
  await AsyncStorage.setItem('speech.bench',JSON.stringify([result(),result({cer:NaN}),result({condition:'x' as any}),null,
   result({scriptId:'other'}),result({restarts:'2' as any}),result({gapsMs:[1,'x' as any]}),result({heardChars:-1})]));
  expect(await loadBench()).toHaveLength(1);
 });
 test('one line per condition and language with the average for each setting',()=>{
  expect(benchLines([result({cer:0.1}),result({cer:0.2}),result({profile:'v1',cer:0.4}),result({condition:'noisy-near',scriptId:'ja-weekend',profile:'v1',cer:0.33})])).toEqual([
   '시험 잡음·가까이 · 일본어: v1 33%(1회)',
   '시험 조용·멀리 · 한국어: v2 15%(2회) · v1 40%(1회)',
  ]);
 });
 test('the screen keeps no words: only the numbers above are saved',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../features/routine/SpeechBenchScreen.tsx'),'utf8');
  expect(src).toMatch(/saveBench\(\{at:[^}]*gapsMs:stats\.gapsMs\}\)/);
  expect(src).not.toMatch(/saveBench\([^)]*heard[,}]/);
  for(const word of ['supabase','fetch(','update(','reward'])expect(src).not.toContain(word);
 });
});
