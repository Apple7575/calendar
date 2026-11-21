// 말하기 새 디자인(11/15): 주제마다 표지(SVG 장면 + 동물 포스터), 대표색은 말하는 화면 배경 시작색.
import React from 'react';
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import {coverTint,longRadioCoverImage,radioCoverAnimal,radioCoverKey,RadioCover,speakingCoverImage,SPEAKING_COVER_IMAGES} from '../features/routine/RadioCovers';
import {speakingCoverId,speakingCoverScenes} from '../features/routine/speakingCoverScenes';
import {SPEAKING_TOPICS} from '../lib/speakingTopics';
import {SPEAKING_ACCENT,speakingTheme} from '../features/routine/speaking/speakingTheme';
const renderer=require('react-test-renderer');

describe('speaking covers',()=>{
 test('every built-in topic has its own drawn cover, packs share the pack cover, unknown topics the default one',()=>{
  // 언어 갈래(today-story@ja-JP)는 바탕 주제의 표지를 쓴다.
  const drawn=SPEAKING_TOPICS;
  expect(speakingCoverId('today-story@ja-JP')).toBe('speaking:today-story');
  const keys=drawn.map(t=>speakingCoverId(t.id));
  expect(keys).toEqual(drawn.map(t=>'speaking:'+t.id));
  for(const k of keys)expect(radioCoverKey(k)).toBe(k);
  expect(new Set(keys.map(coverTint)).size).toBe(keys.length);
  expect(speakingCoverId('pack-ko-abc')).toBe('speaking:pack');
  expect(speakingCoverId('pack-en-abc')).toBe('speaking:pack');
  expect(speakingCoverId('gone')).toBe('speaking:default');
  expect(speakingCoverId(undefined)).toBe('speaking:default');
  expect(Object.keys(speakingCoverScenes)).toHaveLength(14);
 });
 test('a speaking key the covers do not know falls back to the speaking default, not a radio story',()=>{
  expect(radioCoverKey('speaking:nope')).toBe('speaking:default');
  expect(radioCoverKey('nope')).toBe('ep01');
 });
 test('tints are hex colours and the English interview cover stays green, away from the sky-blue accent',()=>{
  for(const k of Object.keys(speakingCoverScenes))expect(coverTint(k)).toMatch(/^#[0-9A-Fa-f]{6}$/);
  const [r,g,b]=[1,3,5].map(i=>parseInt(coverTint('speaking:english-interview').slice(i,i+2),16));
  expect(g).toBeGreaterThan(r);expect(g).toBeGreaterThan(b);
  expect(SPEAKING_ACCENT).toBe('#5EC8FF');expect(speakingTheme().colors.primary).toBe(SPEAKING_ACCENT);expect(speakingTheme().isDark).toBe(true);
 });
 test('each cover draws with an animal poster and is named for VoiceOver',()=>{
  for(const k of Object.keys(speakingCoverScenes)){
   expect(radioCoverAnimal(k)).toMatch(/^C\d\d$/);
   let tree:any;renderer.act(()=>{tree=renderer.create(<RadioCover id={k} label="임원 면접" size="tile"/>)});
   expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='임원 면접 표지').length).toBeGreaterThan(0);
   renderer.act(()=>tree.unmount());
  }
 });
 test('each topic id maps to its own image, packs and unknown topics to the default image, radio keys have none',()=>{
  const ids=SPEAKING_TOPICS.map(t=>t.id);
  const imgs=ids.map(id=>speakingCoverImage(speakingCoverId(id)));
  for(const i of imgs)expect(i).not.toBeNull();
  expect(new Set(imgs).size).toBe(ids.length);
  const def=SPEAKING_COVER_IMAGES['speaking:default'];
  expect(def).toBeDefined();
  expect(imgs).not.toContain(def);
  expect(speakingCoverImage(speakingCoverId('pack-ko-abc'))).toBe(def);
  expect(speakingCoverImage(speakingCoverId('gone'))).toBe(def);
  expect(speakingCoverImage('speaking:nope')).toBe(def);
  expect(speakingCoverImage('ep01')).toBeNull();
  expect(speakingCoverImage('program:n2')).toBeNull();
 });
 test('speaking and long radio render their registered images without svg',()=>{
  let t:any;renderer.act(()=>{t=renderer.create(<RadioCover id="speaking:life" label="일상" size="thumb"/>)});
  expect(t.root.findAll((n:any)=>n.props.source===SPEAKING_COVER_IMAGES['speaking:life']).length).toBeGreaterThan(0);
  expect(t.root.findAll((n:any)=>n.props.viewBox!==undefined).length).toBe(0);
  renderer.act(()=>t.unmount());
  renderer.act(()=>{t=renderer.create(<RadioCover id="ep01" label="아침" size="thumb"/>)});
  expect(longRadioCoverImage('ep01')).not.toBeNull();
  expect(longRadioCoverImage('program:original')).not.toBe(longRadioCoverImage('ep01'));
  expect(t.root.findAll((n:any)=>n.props.source===longRadioCoverImage('ep01')).length).toBeGreaterThan(0);
  expect(t.root.findAll((n:any)=>n.props.viewBox!==undefined).length).toBe(0);
  renderer.act(()=>t.unmount());
 });
});
