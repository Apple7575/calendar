import {attachPaperPhoto,createPaperSheet,parsePaperState,paperStage} from '../features/paperRoutine/model';
import {paperHtml} from '../features/paperRoutine/printHtml';

const id='paper-2026-11-13-12345678-1234-4123-8123-123456789abc';
const make=()=>createPaperSheet(id,'2026-11-13',['기출 1번 풀기'], '2026-11-12T12:00:00.000Z');
test('night and morning attach to the immutable paper id, preserving the night photo',()=>{
 const initial=make(),night=attachPaperPhoto(initial,'night',{uri:'file:///night.jpg',takenAt:'2026-11-12T12:00:00.000Z'},id);
 expect(paperStage(initial)).toBe('prepared');expect(paperStage(night)).toBe('nightCaptured');
 const morning=attachPaperPhoto(night,'morning',{uri:'file:///morning.jpg',takenAt:'2026-11-13T00:00:00.000Z'},id);
 expect(morning.id).toBe(id);expect(morning.nightPhoto).toEqual(night.nightPhoto);expect(paperStage(morning)).toBe('paired');expect(initial.nightPhoto).toBeUndefined();
});
test('rejects a morning without night or confirmation of a different paper',()=>{
 expect(()=>attachPaperPhoto(make(),'morning',{uri:'file:///m.jpg',takenAt:'2026-11-13T00:00:00Z'},id)).toThrow();
 expect(()=>attachPaperPhoto(make(),'night',{uri:'file:///n.jpg',takenAt:'2026-11-12T12:00:00Z'},'another-paper')).toThrow();
});
test('rejects impossible dates, unsafe ids and remote photos',()=>{
 expect(()=>createPaperSheet('../a','2026-11-13',[],new Date().toISOString())).toThrow();
 expect(()=>createPaperSheet(id,'2026-02-30',[],new Date().toISOString())).toThrow();
 expect(()=>attachPaperPhoto(make(),'night',{uri:'https://example.com/private.jpg',takenAt:'2026-11-12T12:00:00Z'},id)).toThrow();
});
test('bad saved data fails visibly; a missing store is an empty state',()=>{
 expect(parsePaperState(null)).toEqual({version:1,sheets:[]});
 expect(()=>parsePaperState('{broken')).toThrow();
 expect(()=>parsePaperState(JSON.stringify({version:2,sheets:[]}))).toThrow();
 const sheet=make();expect(parsePaperState(JSON.stringify({version:1,sheets:[sheet]})).sheets[0]).toEqual(sheet);
});
test('one A4 monochrome sheet escapes untrusted task text and repeats the exact id',()=>{
 const sheet=createPaperSheet(id,'2026-11-13',['<script>alert("x")</script> & 계획'], '2026-11-12T12:00:00Z');
 const html=paperHtml(sheet);
 expect(html).toContain('size:A4 portrait');expect(html).toContain('아침 메모');expect(html).toContain('&lt;script&gt;');expect(html).not.toContain('<script>alert');
 expect(html.split(id).length-1).toBeGreaterThanOrEqual(2);expect(html).toContain('window.print()');expect(html).not.toContain('https://');
});
