# video-curate 배포 순서 (대표님 승인 뒤)

아직 배포하지 않았다. 아래 순서대로 한 번에 한다. 저장소에는 어떤 키도 넣지 않는다.

1. **타입 확인 먼저**
   `deno check supabase/functions/video-curate/index.ts`
2. **표 만들기**: 마이그레이션 `supabase/migrations/20261115000100_today_videos.sql` 적용(`supabase db push`).
3. **YouTube Data API v3 켜기**: Google Cloud 콘솔에서 앱 로그인에 쓰는 같은 프로젝트에 YouTube Data API v3를 사용 설정한다.
   (권한이 없으면 videos.list가 403 → 실행은 실패 `youtube_scope`로 남고 앱은 "유튜브 연결이 필요해요"를 보여 준다.)
4. **함수 비밀 하나 만들기**
   `supabase secrets set VIDEO_CRON_SECRET=<긴 임의 문자열>`
   GOOGLE_CLIENT_ID/SECRET은 google-token-refresh와, OPENAI_API_KEY·HELPER_MODEL은 ai-helper와 같은 값을 그대로 쓴다.
5. **함수 배포 — 반드시 `--no-verify-jwt`**
   `supabase functions deploy video-curate --no-verify-jwt`
   예약 실행(pg_cron)은 사용자 JWT 없이 `x-video-cron` 헤더로 부르기 때문에 게이트웨이의 JWT 확인을 끈다.
   함수가 직접 확인한다: 비밀 헤더가 맞지 않고 맞는 사용자 JWT도 없으면 401(anon 키만 있는 요청도 401).
6. **예약 걸기**
   - SQL 편집기에서 vault 비밀을 만든다. 값은 4번의 VIDEO_CRON_SECRET과 **같은 값**:
     `select vault.create_secret('<4번과 같은 값>', 'video_cron_secret');`
   - `supabase/cron/video-curate.sql`의 `<project-ref>`를 실제 프로젝트 ref로 채워 SQL 편집기에서 한 번 실행한다(파일에는 채운 값을 커밋하지 않는다).
7. **앱에서 확인**: 오늘의 영상 > 설정에서 채널을 켜고 오늘 탭의 [다시 만들기]를 누른다.

실행 시간: 한 번 요청에서 확인·AI 판정은 약 90초 안에서만 하고, 남은 영상은 다음 실행에서 처리한다.
벽시계 한도에 끊겨 `running`으로 남은 실행은 10분이 지나면 앱이 실패로 보고, 다음 실행([다시 만들기] 포함)이 덮어쓴다.
