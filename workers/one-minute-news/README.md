# 気になるニュースを1分解説

従業員20〜300人の会社の経営者に、技術ニュースを1分で解説するサイト。業種・従業員数・悩みを選ぶと「御社ならどうする？」が変わり、「今動く・備える・様子見」まで示す。読者の反応から経営層のニーズを確かめる。

資格学習アプリとは別の独立した Cloudflare Worker で、アプリのコードと DB には依存しない。回答は専用の D1 に保存する。アドレスは当面 `news.shikaku-mochit.com` を使う。

## 最初の公開手順

1. **作業用のフォルダを作る**: 学習アプリの作業ツリーは他のセッションと共有しているので、別に作る。

   ```sh
   cd ~/Developer/it-learning-app
   git fetch origin
   git worktree add --detach ~/Developer/one-minute-news origin/main
   cd ~/Developer/one-minute-news
   npm ci
   npx wrangler login
   ```

2. **DBを作る**: `npm run news:db:create`。表示された `database_id` を `wrangler.jsonc` に書く。
3. **`wrangler.jsonc` を埋める**: `OPERATOR_NAME`（サイトに載る運営者名）と `CONTACT_URL`（`https://` か `mailto:`）を入れ、main に反映する。
4. **公開する**: 作業用のフォルダで実行する。

   ```sh
   git fetch origin
   git checkout --detach origin/main
   npm ci
   npm run news:deploy
   ```

5. **集計画面のパスワードを決める**: `npm run news:password`。推測されにくい長いものにする。

`SITE_URL`・`OPERATOR_NAME`・`CONTACT_URL` のどれかが空の間は「準備中」と表示され、検索エンジンに載らない。`ADMIN_PASSWORD` が未設定の間は集計画面を開けない。

### 独自ドメインへ移すとき

1. [Register domains](https://dash.cloudflare.com/?to=/:account/registrar/register) でドメインを買い、届いた確認メールのリンクを押す。
2. `wrangler.jsonc` の `routes` に `{ "pattern": "<新しいドメイン>", "custom_domain": true }` を足し、`SITE_URL`（末尾の `/` なし）を新しいドメインにして公開する。古いアドレスの `routes` を残しておけば、開いた人を新しいほうへ自動で移す。

## 日々の運用

- **記事を足す**: `src/content.ts` の `ARTICLES` に追加し、3:2の写真か図を `public/img/<id>.webp`（幅1200）と `<id>-s.webp`（幅400。一覧の小さな枠用）に置いて main に反映し、上の手順4を実行する。
  - 本文は3つ合わせて300字以内、会社のタイプ別の文を足しても400字以内（テストで確認している）。
  - `use` は業種別の見立て、`bySize` は規模別の進め方、`byWorry` は悩み別の一歩。関係の薄い悩みは書かない。
  - 海外の話題には `place`（国名）を書く。集計画面で国内と海外の反応を比べられる。
  - 並び順は `src/match.ts` の `rank` が決める（見立ての強さが最優先。同じ見立ての中では、悩みとの一致、似た会社の例の順）。
  - 新聞記事の要約ではなく、企業や官公庁の発表をもとに自分の言葉で書く。
  - 写真は、使ってよいと確かめられたものだけにする。AIで作った絵や、想像で描いた絵は使わない。
    - PR TIMES に載った企業の画像：報道目的なら無償で使える（[利用規約](https://prtimes.jp/common/file/kiyaku_20261101.pdf)の報道規約 第3条）。提供元を書く。企業や PR TIMES から取り下げを頼まれたら応じる。有償の企画には使えない。
    - 企業の自社サイトだけにある画像：多くは無断使用を断っている。広報に許可をもらうまで使わない。
    - NIST など米国政府の写真：著作権の表示が無いものは使える。撮影者を書く。「copyright」と付いた写真は使わない。
    - 使える写真が無いとき：出典の数字を図にする。別の出来事の写真を、その記事の写真のように見せない。
  - 事実を出典の原文と照合したら `checked` に日付を入れる。`null` の記事は本番に出ない。
  - 公開済みの `id` は変えない。URL と過去の回答の両方がこの値を使う。
- **集計を見る**: `/admin`（ユーザー名は何でもよい）。CSV でも保存できる。
  - 会社のタイプ（業種・従業員数・悩み）は、選んだ時点で匿名のまま記録する。もらったリンクで開いただけの人は記録しない。
  - 仮説の判定に使うのは、質問に答えた人だけ。選んだだけの人は分母に入れない。
- **対面で読んでもらう**: `/admin` の「次の方に渡す」を押してから端末を渡す。経路は `interview` と記録される。
- **案内ごとに反応を分ける**: リンクに `?from=mail` のような印（英小文字・数字・ハイフン、20字まで）を付ける。

## 開発

- 画面の明るさは端末の設定に従い、読者が上部のボタンで選べばそれを優先する（`public/theme.js`。選択は端末だけに残る）。
- `npm run news:dev`: 手元のDBで起動する。集計画面も見るときは `workers/one-minute-news/.dev.vars` に `ADMIN_PASSWORD=...` を書く。
- `npx vitest run test/oneMinuteNewsWorker.test.ts`: テスト。
- 集める項目を変えたら、`src/pages.ts` の `/privacy` の説明も直す。
