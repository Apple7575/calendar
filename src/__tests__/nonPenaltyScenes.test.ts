import {focusStartScene,focusRestScene,reviewCompleteScene} from '../features/routine/nonPenaltyScenes';
const timer=(x:any={})=>({id:'t1',subject:'일본어',startedAt:'2026-11-11T00:00:00Z',phase:'focus',running:true,remaining:120,endsAt:120000,duration:120,...x});
test('fresh persisted focus uses its timer key and one task without a reward claim',()=>{
 const event=focusStartScene(undefined,timer(),'기출 한 문제 읽기');
 expect(event).toMatchObject({key:'focus-start:t1',kind:'focus-start',title:'지금은 한 가지만',result:'기출 한 문제 읽기'});
 expect(JSON.stringify(event)).not.toMatch(/적립|지급|보상|\+\d/);
});
test('opening again, resuming, rest skip and no-op never create focus introduction',()=>{
 const t=timer();expect(focusStartScene(t,t,'계획')).toBeNull();
 expect(focusStartScene(timer({running:false}),t,'계획')).toBeNull();
 expect(focusStartScene(timer({phase:'break'}),timer({id:'t2'}),'계획')).toBeNull();
 expect(focusStartScene(timer({phase:'idle',restEndedAt:1}),timer({id:'t2'}),'계획')).toBeNull();
 expect(focusStartScene(undefined,timer({running:false}),'계획')).toBeNull();
});
test('only an actual focus-to-break transition describes stored break seconds',()=>{
 const after=timer({phase:'break',breakSeconds:180,remaining:180});
 expect(focusRestScene(timer(),after)).toMatchObject({key:'focus-rest:t1',kind:'focus-rest',result:'3분 쉬는 시간'});
 expect(focusRestScene(after,after)).toBeNull();expect(focusRestScene(timer(),timer())).toBeNull();
});
test('review summary reads supplied confirmed values and never invents a bonus',()=>{
 expect(reviewCompleteScene('saved-batch',12,['朝','散歩'],0)).toMatchObject({key:'review-complete:saved-batch',result:'12장 학습 완료',detail:expect.stringContaining('朝 · 散歩')});
 expect(reviewCompleteScene('saved-batch',12,[],0).detail).not.toMatch(/적립|\+/);
 expect(reviewCompleteScene('saved-batch',12,[],5).detail).toContain('이번 채점 적립 +5분');
});
