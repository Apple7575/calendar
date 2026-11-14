-- 대표님 승인 뒤 SQL 편집기에서 한 번 실행. 순서 전체는 supabase/functions/video-curate/DEPLOY.md.
-- 매일 19:00 UTC(= 한국 04:00)에 video-curate 함수를 부른다.
-- 이 호출은 사용자 JWT가 없어서 게이트웨이 JWT 확인을 통과하지 못한다:
--   함수는 반드시 `supabase functions deploy video-curate --no-verify-jwt`로 배포한다(함수가 비밀 헤더·JWT를 직접 확인, 없으면 401).
-- 먼저 vault에 비밀 'video_cron_secret'을 만들어 두고(함수 비밀 VIDEO_CRON_SECRET과 같은 값), 아래 주소의 <project-ref>를 채운다.
-- 이 파일에는 어떤 키도 적지 않는다(비밀은 vault에서만 읽는다).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'video-curate-daily',
  '0 19 * * *',
  $$
  select net.http_post(
    -- <project-ref>: 적용 전에 채움
    url := 'https://<project-ref>.supabase.co/functions/v1/video-curate',
    headers := jsonb_build_object(
      'x-video-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'video_cron_secret'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $$
);
