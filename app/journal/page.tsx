'use client';
import {useEffect,useState,useCallback} from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import {PageTabs,type PageTab} from '@/components/ui/PageTabs';
import { buttonClass } from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import JournalTimeline from '@/components/journal/JournalTimeline';
import {requestShellRefresh} from '@/lib/shell/refresh';
import type {JournalRecord,JournalType} from '@/lib/journal/model';
import c from '@/components/progress/progressCompact.module.css';
import t from '@/components/today/todayView.module.css';
import styles from '@/components/journal/journal.module.css';
type Listing={records:JournalRecord[];months:string[]};
const filters:PageTab<JournalType|'all'>[]=[{id:'all',label:'すべて'},{id:'daily',label:'日次の記録'},{id:'weekly',label:'週間レポート'},{id:'checkpoint',label:'節目'}];
function monthNow(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;}
export default function JournalPage(){
  // 「今月」は閲覧者の端末の時刻で決める。サーバー描画（UTC）で決めると月初0〜9時(JST)に月がずれ、ハイドレーションが食い違う。
  const [month,setMonth]=useState(''),[type,setType]=useState<JournalType|'all'>('all');
  const [listing,setListing]=useState<Listing|null>(null),[error,setError]=useState(''),[syncError,setSyncError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
  const sync=useCallback(async(signal?:AbortSignal)=>{
    return fetch('/api/journal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}),signal}).then(async response=>{
      if(!response.ok)throw new Error(response.status===401?'記録を見るにはログインしてください。':'新しい記録の保存を完了できませんでした。保存済みの記録は引き続き閲覧できます。');
      const result=await response.json();setSyncError(result.pending?'過去の記録を整理しています。しばらくして更新すると続きが表示されます。':'');setRevision(n=>n+1);requestShellRefresh('report');
    }).catch(e=>{if(!signal?.aborted)setSyncError(e instanceof Error?e.message:'記録の保存に失敗しました。');});
  },[]);
  useEffect(()=>{const controller=new AbortController();void sync(controller.signal);return()=>controller.abort();},[sync]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 端末の時刻はマウント後にしか読めない
  useEffect(()=>{setMonth(monthNow());},[]);
  useEffect(()=>{
    if(!month)return;
    const controller=new AbortController();
    fetch(`/api/journal?month=${month}&type=${type}`,{signal:controller.signal}).then(async res=>{if(!res.ok)throw new Error(res.status===401?'記録を見るにはログインしてください。':'記録を読み込めませんでした。時間をおいて再試行してください。');return res.json();}).then((data:Listing)=>{setListing(data);setError('');setLoading(false);}).catch(e=>{if(!controller.signal.aborted){setError(e.message);setLoading(false);}});
    return()=>controller.abort();
  },[month,type,revision]);
  const changeMonth=(value:string)=>{setMonth(value);setLoading(true);};
  return <main className={`${t.view} ${c.theme}`}>
    <PageHeader
      title="学習の記録"
      description="積み重ねた学びを、あとから何度でも振り返れます。"
      actions={<><Link href="/report" className={buttonClass("secondary","sm")}>直近7日のレポート</Link><label><span className="sr-only">表示する月</span><select value={month} onChange={e=>changeMonth(e.target.value)} className="min-h-10 cursor-pointer rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800">{(listing?.months??(month?[month]:[])).map(m=><option key={m} value={m}>{Number(m.slice(0,4))}年{Number(m.slice(5))}月</option>)}</select></label></>}
      tabs={<PageTabs label="記録の種類" tabs={filters} current={type} onSelect={value=>{if(type!==value){setType(value);setLoading(true);}}}/>}
    />
    <div className="page-body">
      <div className={`${styles.stack} pt-4 lg:pt-8`}>
        {syncError&&<p className={`${c.card} text-sm`} role="status">{syncError} <button type="button" className={`${styles.textButton} ${c.inlineLink}`} onClick={()=>void sync()}>更新する</button></p>}
        {error?<p role="alert" className={`${c.card} text-sm`}>{error} <button type="button" className={`${styles.textButton} ${c.inlineLink}`} onClick={()=>setRevision(n=>n+1)}>再試行</button> <Link href="/login" className={c.inlineLink}>ログイン</Link></p>
          :loading?<p className={`${c.card} ${styles.empty} text-sm`} role="status">記録をひらいています…</p>
          :listing?.records.length?<JournalTimeline records={listing.records}/>
          :<div className={`${c.card} ${styles.empty}`}><Icon name="book-open"/><p className="text-sm font-semibold">{type==='all'?'この月には、まだ記録がありません。':'この月に、選択した種類の記録はありません。'}</p><p className={c.note}>学んだ日々の歩みを、ここに残していきます。</p><p className="mt-3"><Link href="/today" className={c.inlineLink}>今日の学習へ</Link></p></div>}
        <p className={`${c.footnote} text-center`}>一日、一問。その積み重ねが、あなたの学習史に。<br/><Link href="/progress" className={`${c.inlineLink} mt-2 inline-block`}>現在の進捗を見る</Link></p>
      </div>
    </div>
  </main>;
}
