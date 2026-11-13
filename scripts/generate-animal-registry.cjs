const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'../assets/animals/runtime'),manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
const {verifyApprovedClip}=require('./lib/animal-approval.cjs');
for(const character of manifest.filter(c=>Number(c.id.slice(1))>=6))for(const [slot,clip]of Object.entries(character.actions))verifyApprovedClip(character.id,clip,root,slot);
const characters=manifest.map(c=>c.id),actions=[...new Set(manifest.flatMap(c=>Object.keys(c.actions)))];
const out=["// Generated from the supplied manifest. Run node scripts/generate-animal-registry.cjs.",
 "import manifest from '../../../assets/animals/runtime/manifest.json';",
 'export type AnimalCharacterId='+characters.map(JSON.stringify).join('|')+';',
 'export type AnimalActionId='+actions.map(JSON.stringify).join('|')+';',
 'export type AnimalClip={slug:string;name:string;frames:number;loop:boolean;duration_seconds:number;json:string;poster_frame:number;bytes:number;bitmap_assets:number;hold_first_frame?:boolean;approved_source_sha256?:string;approved_source?:string;approval_scope?:string;approval_basis?:string};',
 'export type AnimalCharacter={id:AnimalCharacterId;name:string;actions:Partial<Record<AnimalActionId,AnimalClip>>&{A01:AnimalClip}};',
 'export const animalCharacters=manifest as AnimalCharacter[];',
 'const loaders:Record<AnimalCharacterId,Partial<Record<AnimalActionId,()=>ReturnType<typeof require>>>>={'];
for(const c of manifest){if(!c.actions.A01)throw Error('Missing idle fallback');out.push(c.id+':{');for(const[id,a]of Object.entries(c.actions)){if(!/^C\d{2}\/[A-Za-z0-9_]+\.json$/.test(a.json)||a.json.split('/')[0]!==c.id||!actions.includes(id))throw Error('Invalid JSON path or action');out.push(id+":()=>require('../../../assets/animals/runtime/"+a.json+"'),");}out.push('},');}
out.push('};','export const hasAnimalAction=(character:AnimalCharacterId,action:AnimalActionId)=>Object.prototype.hasOwnProperty.call(animalCharacters.find(c=>c.id===character)!.actions,action);','export const availableAnimalActions=(character:AnimalCharacterId)=>Object.keys(animalCharacters.find(c=>c.id===character)!.actions) as AnimalActionId[];','export const loadAnimalClip=(character:AnimalCharacterId,action:AnimalActionId)=>(loaders[character][action]??loaders[character].A01)!();','export const animalClip=(character:AnimalCharacterId,action:AnimalActionId)=>{const actions=animalCharacters.find(c=>c.id===character)!.actions;return actions[action]??actions.A01;};','export const sharedClips={');
for(const file of fs.readdirSync(path.join(root,'shared')).filter(f=>f.endsWith('.json')))out.push(JSON.stringify(file.slice(0,-5))+":()=>require('../../../assets/animals/runtime/shared/"+file+"'),");
out.push('};','export type SharedClipId=keyof typeof sharedClips;');
fs.writeFileSync(path.join(__dirname,'../src/features/routine/animalAssets.ts'),out.join('\n')+'\n');
console.log('Generated',characters.length,'characters,',manifest.reduce((n,c)=>n+Object.keys(c.actions).length,0),'registered action loaders');
