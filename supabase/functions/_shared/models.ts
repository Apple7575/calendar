// BL-42: AI 서버 함수가 쓰는 모델과 reasoning_effort를 한 곳에 둔다.
// 배경: gpt-5·gpt-5-mini는 2026-12-11에 API가 종료된다(Kai, OpenAI deprecations 표 11/8 확인).
// 모델을 바꾸는 일은 ① BL-38 시험대로 비교 → ② 대표님 승인 → ③ 아래 DEFAULT_MODELS 한 줄 또는 Supabase 환경값 → ④ 배포 순서로 한다.
// 지금: 리포트 두 자리는 gpt-5.6-sol(결정 #42, 배포 전). 필기·말하기·도우미는 아직 운영 값(gpt-5-mini) — 필기 사진 시험 뒤 정한다.
// Deno 기능을 쓰지 않아 jest(src/__tests__/aiModels.test.ts)와 시험대(scripts/ai-bench)가 그대로 읽는다.

export type Feature='handwriting'|'speaking'|'helper'|'reportLight'|'reportDeep'|'recall';

/** 지금 운영 모델(코드 기본값). 환경값이 있으면 환경값이 이긴다. */
export const DEFAULT_MODELS:Record<Feature,string>={
 handwriting:'gpt-5-mini',   // 필기 사진 인식(공부 보상 인증)
 speaking:'gpt-5-mini',      // 말하기 질문·피드백
 helper:'gpt-5-mini',        // ai-helper 11가지 작업
 reportLight:'gpt-5.6-sol',  // ai-report 일·주 — 대표님 결정 #42(11/8): 블라인드 비교 1등(BL-42 results-2026-11-08.md)
 reportDeep:'gpt-5.6-sol',   // ai-report 월·분기·연·기분·코치 — 같은 결정
 recall:'gpt-5.4-mini-2026-03-17', // 아침 회상(BL-96, 결정 #83) — gpt-5-mini는 2026-12-11 종료라 처음부터 쓰지 않는다
};

/** 함수마다 모델을 바꾸는 환경값 이름. 앞의 두 개는 원래 있던 이름이다(배포된 값은 확인 못 함). */
export const MODEL_ENV:Record<Feature,string>={
 handwriting:'HANDWRITING_MODEL',
 speaking:'SPEAKING_MODEL',
 helper:'HELPER_MODEL',
 reportLight:'REPORT_LIGHT_MODEL',
 reportDeep:'REPORT_DEEP_MODEL',
 recall:'RECALL_MODEL',
};

export function modelFor(feature:Feature,env:(name:string)=>string|undefined):string{
 const v=env(MODEL_ENV[feature])?.trim();
 return v&&/^[a-z0-9][a-z0-9.\-]{1,63}$/.test(v)?v:DEFAULT_MODELS[feature];
}

/** 2026-12-11 API 종료(Kai 확인). 종료일이 지난 모델을 고르면 경고에 쓴다. */
export const RETIRES:Record<string,string>={'gpt-5':'2026-12-11','gpt-5-mini':'2026-12-11'};

/**
 * 모델마다 받는 reasoning_effort가 다르다(Kai, 모델 페이지 11/8).
 *  - gpt-5·gpt-5-mini: minimal·low·medium·high
 *  - gpt-5.4-mini: none·low·medium·high·xhigh  (minimal 없음)
 *  - gpt-5.6-sol·gpt-5.6-terra: none·low·medium·high·xhigh·max  (minimal 없음)
 * 'lightest' = 그 모델이 받는 가장 가벼운 생각 단계. minimal이 없는 모델은 low로 둔다:
 * concept-lab이 gpt-5.4-mini에 이미 low를 보내 운영에서 확인된 값이다(none은 시험대로 따로 잴 수 있다).
 * 표에 없는 모델은 undefined → 요청에서 reasoning_effort를 빼서 모델 기본값을 쓴다(거절당하지 않게).
 */
const EFFORTS:Record<string,readonly string[]>={
 'gpt-5':['minimal','low','medium','high'],
 'gpt-5-mini':['minimal','low','medium','high'],
 'gpt-5.4-mini-2026-03-17':['none','low','medium','high','xhigh'],
 'gpt-5.6-sol':['none','low','medium','high','xhigh','max'],
 'gpt-5.6-terra':['none','low','medium','high','xhigh','max'],
};
export type Effort='lightest'|'low';
export function effortFor(model:string,want:Effort):string|undefined{
 const ok=EFFORTS[model];
 if(!ok)return undefined;
 if(want==='lightest')return ok.includes('minimal')?'minimal':'low';
 return ok.includes(want)?want:undefined;
}
