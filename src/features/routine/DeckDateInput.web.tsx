import React from 'react';
import type {DeckDateInputProps} from './DeckDateInput';
import {Field} from './ui';

/** The web preview has no native date picker, so the date is typed. It is checked before saving. */
export function DeckDateInput({value,onChange,error}:DeckDateInputProps){
 return <Field accessibilityLabel="끝낼 날짜" value={value} onChangeText={onChange} placeholder="2026-12-31" maxLength={10} error={error} helper={value?undefined:'비우면 날짜 없이 지금처럼 공부해요.'}/>;
}
