# #UNAQG：帰り道、小さな仲直り

**台本のみです。実際の音声はありません。** 2026-11-11、Haruka作の短いパイロット1本です。
架空の成人の恋人、悠（29歳）と葵（28歳）が、待ち合わせ後の小さな寂しさを話し、仕事の落ち込みから少し笑顔を取り戻します。
説明する一人語りではなく、ためらい・相づち・小さな冗談・照れを入れました。会話は対等で、話したくない気持ちも尊重します。
N2を目標にした日常会話で、認定されたJLPT難易度ではありません。くだけた形は学習用に読みと訳を添えました。

## ファイルと完成範囲

- `pilot-programs.json`: 原文・文全体の読み・韓国語訳、12ターン、14語、話者/感情/演技メモです。
- `script.md`: 二人の台詞を順に読める日本語・韓国語の校閲用です。実行によって音声は出ません。
- `research.md`: 既存無料経路・公式の感情指定・モバイル再生の対応と、Paul用の費用/許可の選択肢です。
- `production-plan.json`: 将来の承認用仕様です。実行するプログラム・APIリクエストではありません。
- `verify.mjs`, `validation.json`: 原稿形式、訳、タグ、語彙初出、音声未作成などの検査です。
- `preservation.json`: 確認に使った既存ファイルのハッシュと、作業前後の保存検査です。

新規worktreeは `C:/Users/SSAFY/orca/workspaces/routine/crinoid/unaqg-pilot`、ブランチは `feature/haruka-unaqg-dialogue-pilot` です。
Git原本は `docs/content-proposals/unaqg-dialogue-pilot/`、共有先は `C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/content-proposals/unaqg-dialogue-pilot/` です。
アプリのassets外です。既存ep02〜ep06、N2原稿・音声・calendarのWIPを変更していません。

## N2構造との対応

比較対象はcalendarの `assets/radio/n2-programs.json` と `src/lib/longRadio.ts` です。
このN2ファイルは読取時に未追跡WIPだったので、Gitで確定済みの仕様として扱いません。確認時のハッシュを保存します。
calendar読取時のHEADは `4b2af79d`、本作業の分岐元は共通基準の `6eaf8152` です。WIPを持ち込まず、資料だけをcommitします。

| 項目 | 対応 |
| --- | --- |
| 最上位 | 既存と同じ `version`, `source`, `programs`。programsは1本だけです |
| 番組 | `id`, 韓国語の`title`, 日本語の`subtitle`, `level`, `words`, `sentences`を踏襲します |
| 語彙 | `word`, `reading`, 韓国語の`meaning`, 数値の`firstSentence`を踏襲します |
| 区間 | `id`, `ja`, `ko`を踏襲。1区間＝1人の1ターンにし、`reading`を追加しています |
| 新しいメタデータ | `speakers`と各ターンの`speaker`, `emotion`, `direction_ja`, `pauseAfterMs`は編集用の拡張です |
| 音声 | `audio`・音声URL・実測の`durationSeconds`を入れません。架空のファイル名を実在として登録しません |

現行`LongSentence`は話者・感情を扱いません。追加タグをJSONに書いただけで、色分けや声が切り替わるわけではありません。
現行プレイヤーは音声がない区間を飛ばすため、この原稿を番組一覧に追加しても聴けません。今回は登録しません。
`pauseAfterMs`は演出案です。現行プレイヤーの固定区間間隔300msを上書きしません。
将来は、校閲済みの区間MP3と文IDの対応を別manifestに作る必要があります。12ターン一体の音声を得ただけでは、区間移動の互換性を満たしません。

## 日本語の見どころ

`連絡したつもり`（したと思っていた）、`怒ってるわけじゃない`（部分的な否定）、`元気なふり`、`頼れる恋人のつもりが`（期待とのずれ）、`温かいうちに`を扱います。
「反則だよ」はここでは非難ではなく、優しさに照れた比喩です。「もういい」は切り捨てる響きにせず、安心と少しの寂しさを残します。
韓国語訳はこの文脈と恋人同士の自然なくだけた話し方を優先しています。

## 不変条件と次の一手

今回の状態は原稿・調査資料の **review-ready** です。音声制作済み・アプリ実装済み・iPhone確認済みではありません。
学習履歴・FSRS・報酬・お金・Screen Time・既存IDは変えません。新しい実在人物の声の複製も提案しません。
まずPaulが台詞と感情の流れを確認できます。音声制作の方法・有料利用の許可・予算は `research.md` と `production-plan.json` に具体案を置きました。
代表への再確認質問で原稿を止めず、今回許可された範囲を完了しました。音声/TTS・有料API・キー探索・インストール・build/pushは行いません。
