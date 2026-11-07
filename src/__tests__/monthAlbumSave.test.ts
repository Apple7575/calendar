import {saveMonthAlbum,resetMonthAlbumNotice,type MonthAlbumSaveDeps} from '../lib/monthAlbumSave';

// S2-07 저장 흐름(PM 조건): 권한은 추가 전용 requestPermissionsAsync(true). 거절하면 설정 안내 알림창은 한 번만.
function deps(over:Partial<MonthAlbumSaveDeps>={}){
 const d={
  os:'ios' as string,
  requestAddOnly:jest.fn(async(_writeOnly:boolean)=>({granted:true})),
  capture:jest.fn(async(_view:unknown,_o:object)=>'file:///tmp/card.png'),
  saveToLibrary:jest.fn(async(_uri:string)=>{}),
  alert:jest.fn(),
  openSettings:jest.fn(),
  download:jest.fn(),
  ...over,
 };
 return d;
}
beforeEach(()=>resetMonthAlbumNotice());

test('허락되면 1080x1350 PNG로 찍어 사진첩에 저장한다',async()=>{
 const d=deps();
 expect(await saveMonthAlbum({},'2026-11',d)).toBe('saved');
 expect(d.requestAddOnly).toHaveBeenCalledWith(true);
 expect(d.capture).toHaveBeenCalledWith({},expect.objectContaining({format:'png',width:1080,height:1350}));
 expect(d.saveToLibrary).toHaveBeenCalledWith('file:///tmp/card.png');
 expect(d.alert).not.toHaveBeenCalled();
});

test('거절하면 찍지 않고, 설정 안내 알림창은 처음 한 번만',async()=>{
 const d=deps({requestAddOnly:jest.fn(async()=>({granted:false}))});
 expect(await saveMonthAlbum({},'2026-11',d)).toBe('denied');
 expect(await saveMonthAlbum({},'2026-11',d)).toBe('denied');
 expect(await saveMonthAlbum({},'2026-10',d)).toBe('denied');
 expect(d.alert).toHaveBeenCalledTimes(1);
 expect(d.capture).not.toHaveBeenCalled();
 expect(d.saveToLibrary).not.toHaveBeenCalled();
 // 안내의 '설정 열기'를 누르면 설정으로 간다.
 const buttons=(d.alert as jest.Mock).mock.calls[0][2] as {text:string;onPress?:()=>void}[];
 buttons.find(b=>b.text==='설정 열기')!.onPress!();
 expect(d.openSettings).toHaveBeenCalledTimes(1);
});

test('웹은 권한 없이 PNG를 내려받는다',async()=>{
 const d=deps({os:'web',capture:jest.fn(async()=>'data:image/png;base64,AAA')});
 expect(await saveMonthAlbum({},'2026-11',d)).toBe('downloaded');
 expect(d.requestAddOnly).not.toHaveBeenCalled();
 expect(d.download).toHaveBeenCalledWith('data:image/png;base64,AAA','month-album-2026-11.png');
});

test('찍기나 저장이 실패하면 failed, 알림창은 띄우지 않는다',async()=>{
 const d=deps({saveToLibrary:jest.fn(async()=>{throw new Error('disk')})});
 expect(await saveMonthAlbum({},'2026-11',d)).toBe('failed');
 expect(d.alert).not.toHaveBeenCalled();
});
