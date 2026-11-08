// BL-101: 빌드 57 확인표의 GPT 대화 붙여넣기 실기기 줄. 나머지 줄은 빌드를 올릴 때 PM이 더한다.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b57=BUILD_CHECKS.find(b=>b.build===57);
const how=b57?.items.find(i=>i.id==='gpt-voice-import')?.how??'';

describe('빌드 57 확인표',()=>{
 it('맨 위에 있고 최신 빌드다',()=>{
  expect(BUILD_CHECKS[0].build).toBe(57);
  expect(latestBuild()).toBe(57);
 });
 it('웹에서 못 본 것을 실기기에서 본다: 실제 복사 형식, 시간 반영, 돈 없음, 다시 등록 막힘',()=>{
  for(const words of ['붙여넣기','GPT','시간 카드','돈','다시'])expect(how).toContain(words);
 });
});
