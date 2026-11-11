import type {AnimalActionId,AnimalCharacterId} from '../features/routine/animalAssets';
import {availableAnimalActions} from '../features/routine/animalAssets';

/**
 * BL-132 (대표님 2.5초): 친구가 누르지 않아도 저절로 움직인다. 표시 전용이고 저장하는 것은 없다.
 * periodMs는 동작이 시작되는 간격이다. fitMs보다 긴 클립은 다음 동작과 겹치지 않게 그만큼 빠르게 튼다.
 * stuckMs는 재생 끝 알림이 오지 않아도 쉬는 자세로 돌아오게 하는 여유다.
 */
export const IDLE_MOTION={periodMs:2500,fitMs:2200,stuckMs:3500} as const;

/** 곰·고슴도치·수달·고양이의 하품(약 5초)·둘러보기(약 4초)는 2.5초에 들어가지 않아 짧은 가까운 동작으로 바꿨다. */
const FRIEND_TURNS:AnimalActionId[]=['A02','A03','A22','A23','A33','A21'];
/** 검은 고양이: 인사 · 하품 · 발 핥기 · 귀 긁기 · 돌아보기 · 앉기(시안 그대로). */
const IDLE_TURNS:Partial<Record<AnimalCharacterId,AnimalActionId[]>>={C01:FRIEND_TURNS,C02:FRIEND_TURNS,C03:FRIEND_TURNS,C04:FRIEND_TURNS,C05:['A02','A05','A39','A13','A08','A21']};

const preparedTurns=(character:AnimalCharacterId)=>availableAnimalActions(character).filter(id=>id!=='A01');
export const hasIdleMotion=(character:AnimalCharacterId)=>!!IDLE_TURNS[character]||preparedTurns(character).length>0;
export const idleAction=(character:AnimalCharacterId,turn:number):AnimalActionId=>{const ready=IDLE_TURNS[character]??preparedTurns(character),list=ready.length?ready:['A01' as AnimalActionId];return list[turn%list.length];};
export const idleSpeed=(clipSeconds:number)=>Math.max(1,clipSeconds*1000/IDLE_MOTION.fitMs);
/** 지난 동작이 시작된 뒤 주기가 찰 때까지 남은 시간. */
export const idleDelay=(now:number,lastStart:number)=>Math.max(0,IDLE_MOTION.periodMs-(now-lastStart));
/** 집중 타이머가 돌거나 단계 끝을 기다리는 동안에는 친구가 저절로 움직이지 않는다. */
export const idleMotionOff=(timer?:{phase:string;awaitingChoice?:boolean}|null)=>!!timer&&(timer.phase!=='idle'||timer.awaitingChoice===true);
