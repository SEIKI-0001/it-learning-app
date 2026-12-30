// 環境の型と、公開状態の判定。

export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<{ meta: { changes: number } }>;
  all<T>(): Promise<{ results: T[] }>;
};
export type D1 = { prepare(sql: string): D1Statement };

export type Env = {
  DB: D1;
  LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
  SITE_URL: string;
  OPERATOR_NAME: string;
  CONTACT_URL: string;
  /** 集計画面のパスワード。未設定なら集計画面は開かない。 */
  ADMIN_PASSWORD?: string;
};

/**
 * 本番公開してよい状態か。回答を集める以上、運営者名と問い合わせ先が無いまま出さない。
 * false の間は「準備中」と表示し、noindex にする。
 */
export function isLive(env: Env): boolean {
  return (
    /^https:\/\/[^/]+$/.test(env.SITE_URL) &&
    env.OPERATOR_NAME.trim() !== "" &&
    /^(https:\/\/|mailto:)/.test(env.CONTACT_URL)
  );
}
