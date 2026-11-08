// BL-64 (#37, lead's pick 11/8): the goal's reason in my own voice. Recorded for up to 15 s on the goal form, played on the
// emergency unlock screen. Only on this phone: one file per goal in the app's documents, never in the routine data, the
// backup or the server. The emergency unlock's penalty and words do not change.
const mockFiles=new Map<string,string>();
jest.mock('expo-file-system',()=>{
 const join=(...parts:any[])=>parts.map(p=>typeof p==='string'?p:p.uri).join('/').replace(/([^:\/])\/+/g,'$1/');
 class Directory{uri:string;constructor(...parts:any[]){this.uri=join(...parts);}
  get exists(){return [...mockFiles.keys()].some(k=>k.startsWith(this.uri+'/'))||mockFiles.has(this.uri+'/');}
  create(){mockFiles.set(this.uri+'/','dir');}}
 class File{uri:string;constructor(...parts:any[]){this.uri=join(...parts);}
  get exists(){return mockFiles.has(this.uri);}
  delete(){if(!mockFiles.has(this.uri))throw new Error('missing');mockFiles.delete(this.uri);}
  move(to:File){if(!mockFiles.has(this.uri))throw new Error('missing');if(mockFiles.has(to.uri))throw new Error('exists');mockFiles.set(to.uri,mockFiles.get(this.uri)!);mockFiles.delete(this.uri);this.uri=to.uri;}}
 return {Directory,File,Paths:{document:new Directory('file:///doc')}};
});
import {Platform} from 'react-native';
import {GOAL_VOICE_SECONDS,deleteGoalVoice,discardGoalVoiceTake,goalVoiceName,goalVoiceUri,keepGoalVoice} from '../lib/goalVoice';

const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;
beforeEach(()=>{mockFiles.clear();Platform.OS='ios';});

test('a take is at most 15 seconds',()=>{expect(GOAL_VOICE_SECONDS).toBe(15);});
test('one file per goal, named only from a plain goal id',()=>{
 expect(goalVoiceName('goal-1731000000000')).toBe('goal-1731000000000.m4a');
 for(const bad of ['','../x','a/b','goal 1','..','x'.repeat(65)])expect(goalVoiceName(bad)).toBeNull();
});
test('keeping a take moves it into the goal voice folder, replacing the old one',()=>{
 mockFiles.set('file:///cache/take1.m4a','one');
 keepGoalVoice('goal-1','file:///cache/take1.m4a');
 expect(goalVoiceUri('goal-1')).toBe('file:///doc/goal-voice/goal-1.m4a');
 expect(mockFiles.has('file:///cache/take1.m4a')).toBe(false);
 mockFiles.set('file:///cache/take2.m4a','two');
 keepGoalVoice('goal-1','file:///cache/take2.m4a');
 expect(mockFiles.get('file:///doc/goal-voice/goal-1.m4a')).toBe('two');
});
test('no file, no voice; a removed goal voice is gone; removing twice is quiet',()=>{
 expect(goalVoiceUri('goal-2')).toBeNull();
 mockFiles.set('file:///cache/t.m4a','v');keepGoalVoice('goal-2','file:///cache/t.m4a');
 deleteGoalVoice('goal-2');expect(goalVoiceUri('goal-2')).toBeNull();
 expect(()=>deleteGoalVoice('goal-2')).not.toThrow();
 expect(()=>deleteGoalVoice('../etc')).not.toThrow();
});
test('a take not kept is thrown away',()=>{
 mockFiles.set('file:///cache/t.m4a','v');discardGoalVoiceTake('file:///cache/t.m4a');
 expect(mockFiles.has('file:///cache/t.m4a')).toBe(false);
 expect(()=>discardGoalVoiceTake('file:///cache/none.m4a')).not.toThrow();
});
test('not on the web preview',()=>{
 mockFiles.set('file:///doc/goal-voice/goal-3.m4a','v');
 Platform.OS='web';expect(goalVoiceUri('goal-3')).toBeNull();
});
test('the voice stays on this phone: no server, no routine data, no speech-to-text',()=>{
 const src=read('lib/goalVoice.ts');
 expect(src).not.toMatch(/supabase|fetch\(|stt|transcribe|update\(|RoutineData|AsyncStorage/);
});
test('the goal form records, the emergency card plays, deleting a goal deletes its voice, and a switch turns it off',()=>{
 expect(read('features/routine/GoalForm.tsx')).toContain('<GoalVoiceField');
 const emergency=read('features/routine/EmergencyUnlockScreen.tsx');
 expect(emergency).toContain('<GoalVoicePlay goalId={goal.id}/>');
 expect(emergency).toContain('누르는 순간 벌점이 기록되고 되돌릴 수 없어요.');
 expect(read('features/routine/GoalDetailScreen.tsx')).toMatch(/deleteGoal\(current,goal\.id\)[\s\S]{0,120}deleteGoalVoice\(goal\.id\)/);
 expect(read('lib/featureSwitches.ts')).toMatch(/goalVoice:\{kind:'feature',title:'내 목소리로 듣는 목표 이유'/);
 // Paul 11/8: the microphone reason names the goal voice too (both Info.plist and the speech plugin).
 const app=read('../app.json');
 expect(app.split('말하기 연습과 목표 이유 녹음을 위해 마이크를 사용합니다.').length-1).toBe(2);
 expect(app).not.toContain('이 폰에만');
});
