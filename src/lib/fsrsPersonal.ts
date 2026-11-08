// BL-88: 복습 간격 계산기 고르기. 개인 숫자가 멀쩡하고 스위치가 켜져 있을 때만 개인 숫자를 쓴다.
import {fsrs} from 'ts-fsrs';
import {featureSwitches} from './featureSwitches';
import {PERSONAL_FSRS_W} from './fsrsPersonalParams';

const WEIGHT_COUNT=21; // ts-fsrs 5.2.3(FSRS-6)
const BASE={request_retention:0.9,enable_fuzz:false};

const usable=(w:unknown):w is readonly number[]=>Array.isArray(w)&&w.length===WEIGHT_COUNT
 &&w.every(n=>Number.isFinite(n)&&n>=0)&&w.slice(0,4).every(n=>n>0); // 앞 넷은 첫 간격이라 0이면 안 된다

const standard=fsrs(BASE);
const personal=usable(PERSONAL_FSRS_W)?fsrs({...BASE,w:PERSONAL_FSRS_W}):null;

export const activeScheduler=()=>personal&&featureSwitches().personalFsrs?personal:standard;
