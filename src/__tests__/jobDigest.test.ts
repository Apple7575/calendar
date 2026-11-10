// 아이디어 #12(BL-122): 조건 맞는 새 공고만 거르는 함수. 가짜 공고만 쓰고 네트워크는 쓰지 않는다.
const core=require('../../scripts/job-digest/core.cjs') as typeof import('../../scripts/job-digest/core.cjs');
const cfg=require('../../scripts/job-digest/config.json');

const job=(o:Partial<Record<'key'|'company'|'title'|'place'|'url'|'text'|'pay',string>>={})=>({key:'gh:x:1',company:'X',title:'Software Engineer, Backend',place:'San Francisco',url:'https://x/1',text:'3+ years of experience. We do sponsor visas.',pay:'',...o});

test('reads years and sponsor wording',()=>{
 expect(core.minYears('You have 3+ years of experience in Go')).toBe(3);
 expect(core.minYears('2-4 years of backend experience')).toBe(2);
 expect(core.minYears('Great team, no number')).toBeNull();
 expect(core.sponsor('We are unable to sponsor visas')).toBe('no');
 expect(core.sponsor('Sponsorship is not available')).toBe('no');
 expect(core.sponsor('We do sponsor visas!')).toBe('yes');
 expect(core.sponsor('Join us')).toBe('unknown');
});
test('judge keeps a matching job and drops each wrong kind with a reason',()=>{
 expect(core.judge(job(),cfg)).toMatchObject({ok:true,years:3,sponsor:'yes'});
 expect(core.judge(job({title:'Frontend Engineer'}),cfg).ok).toBe(false);
 expect(core.judge(job({title:'Recruiter'}),cfg)).toMatchObject({ok:false,why:'직무 아님'});
 expect(core.judge(job({title:'Senior Software Engineer'}),cfg)).toMatchObject({ok:false,why:'시니어 직함'});
 expect(core.judge(job({place:'Berlin, Germany'}),cfg)).toMatchObject({ok:false,why:'지역 밖'});
 expect(core.judge(job({text:'We cannot sponsor work visas.'}),cfg)).toMatchObject({ok:false,why:'스폰서 불가 문구'});
 expect(core.judge(job({text:'8+ years of experience'}),cfg).ok).toBe(false);
 expect(core.judge(job({text:'Nothing about years'}),cfg)).toMatchObject({ok:true,years:null,sponsor:'unknown'});
});
test('both board shapes become the same fields',()=>{
 const gh=core.fromGreenhouse({token:'s',name:'S'},{jobs:[{id:7,title:'Software Engineer',absolute_url:'https://g/7',location:{name:'Seattle'},content:'&lt;p&gt;3 years of experience&lt;/p&gt;'}]});
 expect(gh[0]).toMatchObject({key:'gh:s:7',company:'S',place:'Seattle',url:'https://g/7',text:'3 years of experience'});
 const ab=core.fromAshby({token:'r',name:'R'},{jobs:[{id:'a',title:'Backend Engineer',location:'New York',isRemote:false,jobUrl:'https://a/a',descriptionPlain:'2 years of experience',compensation:{compensationTierSummary:'$1–2'}},{id:'b',title:'Hidden',isListed:false}]});
 expect(ab).toHaveLength(1);expect(ab[0]).toMatchObject({key:'ab:r:a',pay:'$1–2',place:'New York'});
});
test('only unseen jobs come back, once, and the table says what it dropped',()=>{
 const a=job({key:'k1'}),b=job({key:'k2',title:'Software Engineer, Payments'}),c=job({key:'k3',title:'Recruiter'});
 const first=core.pickNew([a,b,c,a],cfg,[]);
 expect(first.fresh.map((j:{key:string})=>j.key).sort()).toEqual(['k1','k2']);
 expect(first.dropped).toEqual({'직무 아님':1});
 expect(core.pickNew([a,b,c],cfg,['k1']).fresh.map((j:{key:string})=>j.key)).toEqual(['k2']);
 expect(core.pickNew([a],cfg,['k1']).fresh).toEqual([]);
});
test('digest names the empty day, the failed company, and keeps pipes out of cells',()=>{
 expect(core.digestMarkdown('2026-11-11',{fresh:[],dropped:{}},cfg,[])).toContain('새 공고가 없습니다');
 const picked=core.pickNew([job({title:'Software Engineer | Core'})],cfg,[]);
 const md=core.digestMarkdown('2026-11-11',picked,cfg,['Ramp(HTTP 500)']);
 expect(md).toContain('Software Engineer / Core');expect(md).toContain('읽지 못한 회사: Ramp(HTTP 500)');expect(md).toContain('공고에 지원 문구');
});

test('sponsor wording: refusals read as no, even "without" and "do not require"; "know" is not "no"',()=>{
 expect(core.sponsor('Must be authorized to work in the US without visa sponsorship')).toBe('no');
 expect(core.sponsor('Candidates who do not require sponsorship are preferred')).toBe('no');
 expect(core.sponsor('Applicants who require sponsorship now or in the future will not be considered')).toBe('no');
 expect(core.sponsor('We know visa sponsorship matters. Visa sponsorship is available.')).toBe('yes');
});
test('title exclusion matches whole words only',()=>{
 expect(core.judge(job({title:'Software Engineer, International Payments'}),cfg).ok).toBe(true);
 expect(core.judge(job({title:'Software Engineer, Studios'}),cfg).ok).toBe(true);
 expect(core.judge(job({title:'Software Engineer, iOS'}),cfg).ok).toBe(false);
 expect(core.judge(job({title:'Software Engineer Intern'}),cfg).ok).toBe(false);
 expect(core.judge(job({title:'Software Engineer Internship'}),cfg).ok).toBe(false);
 expect(core.judge(job({title:'Technical Recruiter'}),cfg).ok).toBe(false);
});
test('remote counts only when nothing else is named; short place words match whole words',()=>{
 for(const p of ['Remote','Remote - US','Remote (United States)','US-Remote','San Francisco / Remote'])expect(core.judge(job({place:p}),cfg).ok).toBe(true);
 for(const p of ['Remote - Germany','Austria','Russia'])expect(core.judge(job({place:p}),cfg)).toMatchObject({ok:false,why:'지역 밖'});
});
test('rows shown and rows marked seen are the same list, also without maxRows',()=>{
 const jobs=Array.from({length:20},(_,i)=>job({key:'k'+i,title:'Software Engineer '+i}));
 const picked=core.pickNew(jobs,cfg,[]);
 expect(core.showRows(picked,{}).length).toBe(15);
 expect(core.showRows(picked,{maxRows:3}).length).toBe(3);
 expect(core.digestMarkdown('2026-11-11',picked,{}).split('\n').filter((l:string)=>l.startsWith('| X |')).length).toBe(15);
});
