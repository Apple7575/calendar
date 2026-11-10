import React, {useEffect, useRef, useState} from 'react';
import {Pressable, TextInput, View} from 'react-native';
import {MEMORY_PICTURE_IDS, setWordMemo, setWordMemoImage, WORD_MEMO_LIMIT, wordMemoImage, wordMemoText} from '../../lib/lapseWords';
import type {Word} from '../../lib/routineModel';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action, Copy, Link} from './ui';
import {MemoryPicture} from './MemoryPicture';

// One-line personal memo for a card. Shown on the back of the card at the next review.
export function WordMemoEditor({word}: {word: Word}) {
  const {colors: c} = useTheme(), {update} = useRoutine();
  const saved = wordMemoText(word), image = wordMemoImage(word);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false), [text, setText] = useState(saved);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const inFlight = useRef(false);
  useEffect(() => { if (!editing) setText(saved); }, [saved, editing]);
  useEffect(() => { setEditing(false); setPicking(false); setMessage(''); }, [word.id]);
  const save = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setMessage('');
    try {
      await update(current => setWordMemo(current, word.id, text));
      setEditing(false);
      setMessage(text.trim() ? '메모를 저장했어요. 다음 복습 때 카드 뒷면에 보여요.' : '메모를 지웠어요.');
    } catch { setMessage('메모를 저장하지 못했어요. 다시 눌러 주세요.'); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const savePicture = async (next: string) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setMessage('');
    try {
      await update(current => setWordMemoImage(current, word.id, next));
      setPicking(false);
      setMessage(next ? '기억 그림을 저장했어요. 정답을 연 뒤에 메모와 함께 보여요.' : '기억 그림을 지웠어요.');
    } catch { setMessage('기억 그림을 저장하지 못했어요. 다시 눌러 주세요.'); }
    finally { inFlight.current = false; setBusy(false); }
  };
  return <View testID="word-memo" style={{gap: 6}}>
    <Copy weight="700">내 메모</Copy>
    {editing ? <>
      <TextInput accessibilityLabel="내 메모" placeholder="헷갈리는 단어, 나만의 연상" placeholderTextColor={c.textMuted} multiline
        maxLength={WORD_MEMO_LIMIT} value={text} onChangeText={setText} autoFocus
        style={{minHeight: 72, borderRadius: 16, padding: 12, color: c.text, backgroundColor: c.inputBg, textAlignVertical: 'top', fontSize: 15}}/>
      <Copy muted size={12}>{[...text].length}/{WORD_MEMO_LIMIT}자 · 비우고 저장하면 지워요</Copy>
      <View style={{flexDirection: 'row', gap: 8, alignItems: 'center'}}>
        <View style={{flex: 1}}><Action compact label={busy ? '저장 중…' : '메모 저장'} disabled={busy} onPress={() => void save()}/></View>
        <Link label="취소" disabled={busy} onPress={() => { setText(saved); setEditing(false); }}/>
      </View>
    </> : <>
      {saved ? <Copy size={14}>{saved}</Copy> : <Copy muted size={13}>헷갈리는 단어나 나만의 연상을 적어 두면 다음 복습 때 같이 보여요.</Copy>}
      <Link label={saved ? '메모 고치기' : '메모 쓰기'} onPress={() => { setText(saved); setEditing(true); setMessage(''); }}/>
    </>}
    <View testID="word-memory-picture" style={{gap: 6, marginTop: 6}}>
      <Copy weight="700">기억 그림</Copy>
      {image ? <View style={{flexDirection: 'row', gap: 12, alignItems: 'center'}}>
        <MemoryPicture id={image} size={64}/>
        <Link label="바꾸기" disabled={busy} onPress={() => setPicking(!picking)}/>
        <Link label="지우기" disabled={busy} onPress={() => void savePicture('')}/>
      </View> : <>
        <Copy muted size={13}>정답을 연 뒤에 메모와 함께 보여요.</Copy>
        <Link label="그림 고르기" disabled={busy} onPress={() => setPicking(!picking)}/>
      </>}
      {picking ? <View testID="memory-picture-grid" style={{flexDirection: 'row', flexWrap: 'wrap', gap: 10}}>
        {MEMORY_PICTURE_IDS.map(id => <Pressable key={id} testID={`memory-picture-${id}`} accessibilityRole="button" accessibilityState={{selected: image === id, disabled: busy}}
          disabled={busy} onPress={() => void savePicture(id)} style={{opacity: busy ? 0.5 : 1}}>
          <MemoryPicture id={id} size={64}/>
        </Pressable>)}
      </View> : null}
    </View>
    {message ? <Copy muted size={12}>{message}</Copy> : null}
  </View>;
}
