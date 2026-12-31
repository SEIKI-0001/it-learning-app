import type { SupabaseClient } from '@supabase/supabase-js';
import type { UserProgress } from '@/types';
import { mergeProgress } from '@/lib/mergeAppState';
import { loadUserAnswers } from '@/lib/serverAppState';
import { hasUnansweredMisses,repairUnansweredMisses } from '@/lib/unansweredRepair';
import { progressRowToProgress,progressToRow,type ProgressRow } from '@/lib/dbMappers';
function payload(userId:string,progress:UserProgress) {
 const row:Record<string,unknown>={...progressToRow(userId,progress)};
 delete row.user_id;delete row.updated_at;return row;
}
export async function saveSharedProgress(db:SupabaseClient,userId:string,incoming:UserProgress,trigger?:{triggerType:string;triggerId:string}) {
 for(let attempt=0;attempt<3;attempt++) {
  const existing=await db.from('user_progress').select('*').eq('user_id',userId).maybeSingle();
  if(existing.error)return {data:null,error:existing.error,repaired:false};
  let saved=existing.data?progressRowToProgress(existing.data as ProgressRow):null;
  let progress=incoming;
  // DB の記録を直して保存したか。合格準備度は直す前の記録で計算してあるので、呼び出し側が計算し直す。
  const repaired=saved!==null&&hasUnansweredMisses(saved);
  // DB か古い画面のどちらかに「未回答による誤答」が残っていると、日付の新しいそちらが勝って
  // 直した習熟度が戻る。合わせる前に両方から除く。
  if(repaired||hasUnansweredMisses(incoming)) {
   const {data:answers,error}=await loadUserAnswers(db,userId);
   if(error)return {data:null,error,repaired:false};
   if(saved)saved=repairUnansweredMisses({progress:saved,answers}).progress;
   progress=repairUnansweredMisses({progress:incoming,answers}).progress;
  }
  const merged=saved?mergeProgress(saved,progress):progress;
  // Cosmetic selection and pity resets are intentional replacements, not facts
  // to union. Keep the caller's selection while merging earned learning records.
  if (merged.checkpointProgress && progress.checkpointProgress) {
    merged.checkpointProgress.rarePityCount = progress.checkpointProgress.rarePityCount;
    const rewards = merged.checkpointProgress.gameful?.rewards;
    if (rewards) {
      const equipped = progress.checkpointProgress.gameful?.rewards?.equippedTitleId;
      if (equipped) rewards.equippedTitleId = equipped;
      else delete rewards.equippedTitleId;
    }
  }
  const result=await db.rpc('save_shared_user_progress',{
   p_user_id:userId,p_original:payload(userId,incoming),p_expected:existing.data??null,p_merged:payload(userId,merged),
   p_trigger_type:trigger?.triggerType??null,p_trigger_id:trigger?.triggerId??null,
  });
  // Rolling deployment: old databases have no aliases yet, so preserve their existing RPC.
  if(result.error?.code==='PGRST202')return {...await db.rpc('save_user_progress_with_readiness_evidence',{p_user_id:userId,p_progress:payload(userId,progress),p_trigger_type:trigger?.triggerType??null,p_trigger_id:trigger?.triggerId??null}),repaired};
  const retryableConflict = result.error?.code === '40001'
   || (result.error?.code === 'P0001' && /(?:PROGRESS_CHANGED_RETRY|ACCOUNT_CHANGED_RETRY)/.test(result.error.message ?? ''));
  if(!retryableConflict)return {...result,repaired};
 }
 return {data:null,error:{code:'P0001',message:'progress changed; retry'},repaired:false};
}
