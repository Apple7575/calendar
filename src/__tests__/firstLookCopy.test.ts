import {emptyData,checkMorning} from '../lib/routineModel';
import {setPriorityPolicy} from '../lib/priorityPlan';
import {firstLookConcept,HOME_METRIC_LABELS} from '../lib/firstLookCopy';

// BL-08(Mason S2-18 #3): 처음 쓰는 사람에게 '공부 → 폰 시간'을 한 줄로. 문구는 실제 규칙(timeWallet·priorityGate)과 같다(Felix 확인).
const DAY='2026-11-07';
describe('오늘 탭 개념 한 줄',()=>{
 test('첫 공부 스위치를 켠 날: 아침 루틴과 첫 공부·필기 사진',()=>{
  const data=setPriorityPolicy(emptyData(),true,DAY);
  expect(firstLookConcept(data,DAY)).toBe('공부하면 폰 쓸 시간이 쌓여요.\n아침 루틴·첫 공부·필기 사진을 마치면 쓸 수 있어요.');
 });
 test('스위치를 끈 날: 아침 루틴만',()=>{
  expect(firstLookConcept(emptyData(),DAY)).toBe('공부하면 폰 쓸 시간이 쌓여요.\n아침 루틴을 마치면 쓸 수 있어요.');
 });
 test('스위치를 켜도 시작일 전이면 아침 루틴만',()=>{
  const data=setPriorityPolicy(emptyData(),true,'2026-11-08');
  expect(firstLookConcept(data,DAY)).toContain('아침 루틴을 마치면');
 });
 test('그날 시간이 한 번이라도 쌓이면 사라진다',()=>{
  const data=checkMorning(checkMorning(emptyData(),DAY,'min',0),DAY,'min',1);
  expect(firstLookConcept(data,DAY)).toBeNull();
 });
});
test('위 칩 이름은 보이는 글자와 읽어 주는 이름이 같다',()=>{
 expect(HOME_METRIC_LABELS).toEqual({streak:'연속 실천',time:'쓸 수 있는 시간',money:'쓸 수 있는 돈'});
});
