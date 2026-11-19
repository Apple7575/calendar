/**
 * 알림을 눌렀을 때 여는 화면 (BL-04, Felix 11/8 결정).
 * 허용 목록에 있는 화면만 연다. 지금 알림들이 보내는 화면 그대로다: 순간 찍기 → Camera, 주간 돌아보기 → WeeklyReview,
 * 밤 돌아보기 → NightReflection, 다음 공부 예약 → FocusTimer. 목록 밖·빈 값·이상한 값은 앱만 열고 아무 데도 가지 않는다.
 * 화면만 고르고 아무것도 시작하지 않는다(focusLink.ts와 같은 원칙). 새 화면을 열려면 이 목록과 테스트를 같이 바꾼다.
 */
// 11/19: 구글 연결 하루 전 알림 → SettingsHub(구글 계정 다시 연결 버튼이 있는 설정 화면).
export const NOTIFICATION_SCREENS=['Camera','WeeklyReview','NightReflection','FocusTimer','SettingsHub'] as const;
export type NotificationScreen=typeof NOTIFICATION_SCREENS[number];

/** 알림 data에서 열 화면. 정확히 목록의 글자일 때만, 아니면 null. */
export function notificationScreen(data:unknown):NotificationScreen|null{
 if(!data||typeof data!=='object'||Array.isArray(data))return null;
 const screen=(data as {screen?:unknown}).screen;
 return typeof screen==='string'&&(NOTIFICATION_SCREENS as readonly string[]).includes(screen)?screen as NotificationScreen:null;
}

/** 알림 본문에 넣는 과목 글. 줄바꿈은 빈칸으로, 20자를 넘으면 19자+…(글자는 이모지도 한 자로 센다). */
export const NOTIFICATION_SUBJECT_MAX=20;
export function notificationSubject(subject:string):string{
 const chars=[...subject.replace(/\s+/g,' ').trim()];
 return chars.length>NOTIFICATION_SUBJECT_MAX?chars.slice(0,NOTIFICATION_SUBJECT_MAX-1).join('')+'…':chars.join('');
}
