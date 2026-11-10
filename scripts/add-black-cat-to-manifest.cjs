// Adds the black cat (C05) to the animal manifest and copies the clips it uses (BL-107).
// Usage: node scripts/add-black-cat-to-manifest.cjs <folder with black_cat_*.json>, then node scripts/generate-animal-registry.cjs
// Safe to run again: C05 is replaced, not added twice.
const fs=require('fs'),path=require('path');
const from=process.argv[2];if(!from)throw Error('Give the folder that holds black_cat_*.json');
const root=path.join(__dirname,'../assets/animals/runtime'),file=path.join(root,'manifest.json'),manifest=JSON.parse(fs.readFileSync(file,'utf8')).filter(c=>c.id!=='C05');
// The motions Diana named come from her table (team-reports/design/black-cat/README.md). Where the cat has no matching clip, the nearest one stands in.
// Activity and prop scenes (sit) are not reached in the app: characterForAction gives them to another friend. They exist so C05 has all 60 like the others.
const clips={A01:'wave',A02:'wave',A03:'head_tilt',A04:'reach_up',A05:'yawn',A06:'jump',A07:'roll_onto_back',A08:'look_back',A09:'walk',A10:'wave',A11:'sit',A12:'sit',A13:'scratch_ear',A14:'sit',A15:'forward_stretch',A16:'loaf',A17:'read_book',A18:'read_book',A19:'sit',A20:'sit',A21:'sit',A22:'clap',A23:'cheer',A24:'hug',A25:'jump',A26:'cheer',A27:'dance',A28:'twirl',A29:'cheer',A30:'sit',A31:'read_book',A32:'paw_to_cheek',A33:'sit',A34:'wave',A35:'cheer',A36:'read_book',A37:'lick_paw',A38:'reach_up',A39:'lick_paw',A40:'rock_side_to_side',A41:'sit',A42:'sit',A43:'sit',A44:'rock_side_to_side',A45:'lie_down',A46:'pounce',A47:'sit',A48:'sit',A49:'sit',A50:'blow_a_kiss',A51:'sit',A52:'sit',A53:'sit',A54:'sit',A55:'sit',A56:'sit',A57:'sit',A58:'look_back',A59:'sit',A60:'wave'};
const names=manifest[0].actions,out=path.join(root,'C05');fs.mkdirSync(out,{recursive:true});
const actions={};
for(const id of Object.keys(names)){
 const clip=clips[id];if(!clip)throw Error('No clip for '+id);
 const name='black_cat_'+clip+'.json',target=path.join(out,name);
 fs.copyFileSync(path.join(from,name),target); // Always copy, so a revised art folder replaces the clips and the frames, length and bytes below follow it.
 const json=JSON.parse(fs.readFileSync(target,'utf8'));
 // Every clip plays once and rests on its first frame, the standing pose. A01 is that rest, so it does not play at all.
 actions[id]={slug:clip,name:names[id].name,frames:json.op-json.ip,loop:false,duration_seconds:Number(((json.op-json.ip)/json.fr).toFixed(3)),json:'C05/'+name,poster_frame:0,bytes:fs.statSync(target).size,bitmap_assets:0,...(id==='A01'?{hold_first_frame:true}:{})};
}
manifest.push({id:'C05',name:'검은 고양이',actions});
fs.writeFileSync(file,JSON.stringify(manifest));
console.log('C05:',Object.keys(actions).length,'actions,',new Set(Object.values(clips)).size,'clips');
