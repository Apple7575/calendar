import type {PaperSheet} from './model';
import {PAPER_TEMPLATE} from './template';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** Keep the existing A4 form; fill its three task lines and add the linking ID. */
export function paperHtml(sheet:PaperSheet){
 let index=0;
 return PAPER_TEMPLATE
  .replace('_______년 ____월 ____일 &nbsp; ______요일',escape(sheet.targetDay))
  .replace(/<div class="line"><\/div>/g,()=>`<div class="line">${escape(sheet.todos[index++]??'')}</div>`)
  .replace('자유 메모 <span','아침 메모 <span')
  .replace('루틴 친구들 · 손으로 쓰는 하루',`루틴 친구들 · 종이 ID ${escape(sheet.id)}`)
  .replace('<p class="tagline">',`<p style="font-size:9px;overflow-wrap:anywhere">종이 ID ${escape(sheet.id)}</p><p class="tagline">`)
  .replace('</style>','.line{font-size:13px;overflow-wrap:anywhere;height:auto}.date{max-width:40mm}header{gap:4mm}footer{overflow-wrap:anywhere;font-size:8px}@media screen and (max-width:820px){body{overflow-x:auto}}\n</style>');
}
