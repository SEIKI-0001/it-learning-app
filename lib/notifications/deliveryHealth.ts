// LINE 通知が届いているかの判定（純関数）。設定画面で本人に知らせるために使う。
//
// push の失敗は notification_deliveries に残るだけで、本人には見えなかった
// （約3か月、毎日失敗していても気づけない状態だった）。

/** 続けてこの回数失敗したら「届いていない」とみなす。1回だけの失敗は一時的な障害かもしれない。 */
export const DELIVERY_FAILURE_THRESHOLD = 2;
/** 判定に読む直近の配信記録の件数（1日1通なので約1年分）。 */
export const DELIVERY_HISTORY_LIMIT = 400;

export type DeliveryRecord = { status: string; local_date: string };

/** 届かなくなった最初の日。 */
export type DeliveryFailure = { since: string };

/** 新しい順の配信記録から、直近で続いている失敗を見つける。届いていれば null。 */
export function findDeliveryFailure(records: DeliveryRecord[]): DeliveryFailure | null {
  let count = 0;
  let since = "";
  for (const record of records) {
    if (record.status === "sent") break;
    // pending は結果がまだ分からないので、数えずに飛ばす。
    if (record.status !== "failed") continue;
    count += 1;
    since = record.local_date;
  }
  return count >= DELIVERY_FAILURE_THRESHOLD ? { since } : null;
}
