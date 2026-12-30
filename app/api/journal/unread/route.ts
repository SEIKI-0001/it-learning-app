import {journalContext,journalJson} from '@/lib/journal/http';
import {readUnreadWeekly} from '@/lib/journal/repository';
export const runtime='nodejs';
/** ナビの未読バッジ用。まだ開いていない最新の週間レポートだけを返す（本文は返さない）。 */
export async function GET() {
  const ctx=await journalContext();if(ctx.error)return ctx.error;
  try {return journalJson({weekly:await readUnreadWeekly(ctx.db,ctx.userId)});}catch{return journalJson({error:'load_failed'},503);}
}
