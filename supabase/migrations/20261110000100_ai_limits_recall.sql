-- BL-96 (결정 #83): 아침 회상 AI는 하루 1회. 다른 기능과 달리 처음부터 막는다(enforce=true). 앱의 RECALL_DAILY_LIMIT과 같은 값.
insert into public.ai_limits (fn, daily, enforce, note)
values ('handwriting-recall', 1, true, '결정 #83: 아침 회상 하루 1회')
on conflict (fn) do update set daily = excluded.daily, enforce = excluded.enforce, note = excluded.note;
