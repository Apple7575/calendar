import React,{useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {ButtonSoundFeedbackContext,buttonSoundStore,useButtonSoundPreference,useButtonSoundAccount,useButtonSoundPlayback} from '../../lib/buttonSound';
import {buttonSoundSupported} from '../../lib/buttonSoundNative';
import {BUTTON_SOUNDS,OFF_BUTTON_SOUND,type ButtonSoundPreference} from '../../lib/buttonSoundStore';
import {Action,CardView,Choice,Copy,Notice} from './ui';
import {space} from '../../theme/tokens';

export function ButtonSoundSettingsCard(){
  const account=useButtonSoundAccount();
  return <ButtonSoundFeedbackContext.Provider value={false}><SoundSettings key={account} account={account}/></ButtonSoundFeedbackContext.Provider>;
}

function SoundSettings({account}:{account:string}){
  const requestPreview=useButtonSoundPlayback();
  const snapshot=useButtonSoundPreference(account),[draft,setDraft]=useState<ButtonSoundPreference>(OFF_BUTTON_SOUND);
  const [busy,setBusy]=useState<'save'|'preview'|null>(null),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
  const mounted=useRef(true),pending=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
  useEffect(()=>{if(snapshot.loaded)setDraft(snapshot.preference)},[snapshot.loaded,snapshot.preference]);
  const inactive=!account||!snapshot.loaded||!!busy||!!snapshot.error;
  const choose=(next:ButtonSoundPreference)=>{setDraft(next);setMessage('');setFailed(false)};
  const save=async()=>{
    if(inactive||pending.current)return;
    pending.current=true;setBusy('save');setMessage('');
    try {
      await buttonSoundStore.save(account,draft);
      if(mounted.current){setFailed(false);setMessage(draft.soundId?'이 기기의 현재 계정에 저장했어요.':'버튼 소리를 껐어요.')}
    } catch {if(mounted.current){setFailed(true);setMessage('저장하지 못했어요. 이전 설정을 유지해요. 다시 시도해 주세요.')}}
    finally{pending.current=false;if(mounted.current)setBusy(null)}
  };
  const preview=async()=>{
    if(inactive||pending.current||!draft.soundId)return;
    pending.current=true;setBusy('preview');setMessage('');
    const result=await requestPreview(draft);
    if(mounted.current){
      setFailed(result==='failed');
      setMessage(result==='requested'?'미리듣기를 요청했어요. 무음 설정이나 기기 음량에 따라 안 들릴 수 있어요.':result==='unsupported'?'이 앱에서는 버튼 소리를 재생할 수 없어요. 선택은 저장할 수 있어요.':result==='suppressed'?'지금은 재생을 요청하지 않았어요. 잠시 후 다시 눌러 주세요.':'소리를 불러오지 못했어요. 다시 시도해 주세요.');
      setBusy(null);
    }
    pending.current=false;
  };
  return <CardView>
    <Copy variant="section">버튼 소리</Copy>
    <Copy variant="caption" muted>처음에는 꺼져 있어요. 소리를 고른 뒤 저장하면 버튼을 누를 때 짧게 반응해요.</Copy>
    {!buttonSoundSupported?<Notice>현재 앱 환경에서는 재생할 수 없어요. 선택은 저장할 수 있지만 미리듣기와 버튼 소리는 지원되는 iPhone 앱에서 사용할 수 있어요.</Notice>:<Copy variant="caption" muted>무음 스위치와 기기 소리 설정을 따라요. 실제 크기는 기기 음량에 따라 달라요.</Copy>}
    {!account?<Notice>계정 준비가 끝나면 설정할 수 있어요.</Notice>:!snapshot.loaded?<Copy muted variant="caption">설정을 읽고 있어요.</Copy>:null}
    <Choice label="끄기" selected={draft.soundId===null} disabled={inactive} onPress={()=>choose({...draft,soundId:null})} fill/>
    <View style={{gap:space.xs}}>{BUTTON_SOUNDS.map(sound=><Choice key={sound.id} label={sound.name} selected={draft.soundId===sound.id} disabled={inactive} onPress={()=>choose({...draft,soundId:sound.id})} fill/>)}</View>
    <Copy variant="label">작은 음량</Copy>
    <View style={{flexDirection:'row',gap:space.sm,flexWrap:'wrap'}}>
      <Choice label="아주 작게" selected={draft.volume==='veryQuiet'} disabled={inactive} onPress={()=>choose({...draft,volume:'veryQuiet'})}/>
      <Choice label="작게" selected={draft.volume==='quiet'} disabled={inactive} onPress={()=>choose({...draft,volume:'quiet'})}/>
    </View>
    <Action label="고른 소리 미리듣기" secondary loading={busy==='preview'} disabled={inactive||!draft.soundId||!buttonSoundSupported} onPress={()=>{void preview()}}/>
    <Action label="버튼 소리 저장" loading={busy==='save'} disabled={inactive} onPress={()=>{void save()}}/>
    <Copy variant="caption" muted>이 기기의 현재 계정에만 저장해요. 백업이나 다른 기기에는 옮겨지지 않아요. 미리듣기는 설정을 바꾸지 않아요.</Copy>
    {snapshot.error?<Notice tone="error" actionLabel="다시 읽기" onAction={()=>{void buttonSoundStore.load(account)}}>{snapshot.error}</Notice>:null}
    {message?<Notice tone={failed?'error':'info'}>{message}</Notice>:null}
  </CardView>;
}
