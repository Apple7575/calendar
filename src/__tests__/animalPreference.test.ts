const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore.set(k,v)})}));
const KEY='routine.animal.character.v1';
type Prefs=typeof import('../lib/animalPreference');
const fresh=()=>{jest.resetModules();return require('../lib/animalPreference') as Prefs};
const shown=(p:Prefs)=>{const React=require('react'),renderer=require('react-test-renderer');let value='';const Probe=()=>{value=p.useAnimalCharacter();return null};renderer.act(()=>{renderer.create(React.createElement(Probe))});return value};
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>mockStore.clear());
test('the black cat can be chosen and comes back after a restart',async()=>{
 await fresh().setAnimalCharacter('C05');
 expect(mockStore.get(KEY)).toBe('C05');
 const next=fresh();await next.loadAnimalPreference();
 expect(shown(next)).toBe('C05');
});
test('an unknown saved value keeps the default friend, and is refused when set',async()=>{
 mockStore.set(KEY,'C99');
 const p=fresh();await p.loadAnimalPreference();
 expect(shown(p)).toBe('C05');
 await expect(p.setAnimalCharacter('C99' as never)).rejects.toThrow();
 expect(mockStore.get(KEY)).toBe('C99');
});

test('a new companion can be saved and restored without changing the preference key',async()=>{
 await fresh().setAnimalCharacter('C17');
 expect(mockStore.get(KEY)).toBe('C17');
 const next=fresh();await next.loadAnimalPreference();expect(shown(next)).toBe('C17');
});

test.each(['C01','C02','C03','C04'])('retired preference %s displays C05 without rewriting its saved ID',async id=>{
 mockStore.set(KEY,id);const p=fresh();await p.loadAnimalPreference();expect(shown(p)).toBe('C05');expect(mockStore.get(KEY)).toBe(id);
 await expect(p.setAnimalCharacter(id as never)).rejects.toThrow();expect(mockStore.get(KEY)).toBe(id);
});
