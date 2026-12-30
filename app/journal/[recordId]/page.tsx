'use client';
import {use,useEffect,useState,type ReactNode} from 'react';
import PageHeader from '@/components/ui/PageHeader';
import {requestShellRefresh} from '@/lib/shell/refresh';
import WeeklyReportView,{WeeklyReportActions} from '@/components/report/WeeklyReportView';
import {JournalMetrics,formatJournalDate,formatStudyTime,studyTimeNote} from '@/components/journal/JournalTimeline';
import type {JournalRecord} from '@/lib/journal/model';
import c from '@/components/progress/progressCompact.module.css';
import t from '@/components/today/todayView.module.css';
import styles from '@/components/journal/journal.module.css';

function Section({title,children}:{title:string;children:ReactNode}) {return <section className={c.card}><h2 className={c.title}>{title}</h2>{children}</section>;}

export default function JournalDetailPage({params}:{params:Promise<{recordId:string}>}) {
  const {recordId}=use(params);
  const [record,setRecord]=useState<JournalRecord|null>(null),[error,setError]=useState(''),[readError,setReadError]=useState(false),[revision,setRevision]=useState(0);
  useEffect(()=>{const controller=new AbortController();fetch(`/api/journal/${recordId}`,{signal:controller.signal}).then(async res=>{if(!res.ok)throw new Error(res.status===404?'この記録は見つかりませんでした。':'記録を読み込めませんでした。');return res.json();}).then(data=>{setRecord(data.record);setError('');}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});return()=>controller.abort();},[recordId,revision]);
  // Runs after the fetched record has rendered. Prefetching a link never reaches this effect.
  useEffect(()=>{if(!record||record.first_viewed_at)return;let active=true;fetch(`/api/journal/${record.id}/view`,{method:'POST'}).then(res=>{if(res.ok)requestShellRefresh('report');if(active)setReadError(!res.ok);}).catch(()=>{if(active)setReadError(true);});return()=>{active=false;};},[record]);
  const f=record?.snapshot.facts;
  const title=!record?'学習の記録':record.record_type==='weekly'?'週間レポート':record.record_type==='daily'?'日次の記録':`${record.snapshot.checkpoint?.label} 突破`;
  const period=record?`${formatJournalDate(record.period_start)}${record.period_end!==record.period_start?` – ${formatJournalDate(record.period_end)}`:''}`:undefined;
  const weekly=record?.record_type==='weekly'&&f&&record.narrative?{facts:f,narrative:record.narrative}:null;
  const retry=<button type="button" className={`${styles.textButton} ${c.inlineLink}`} onClick={()=>setRevision(n=>n+1)}>再試行</button>;
  return <main className={`${t.view} ${c.theme}`}><PageHeader back={{href:'/journal',label:'学習の記録'}} title={title} description={period}/><div className={`page-body ${weekly?'page-body-wide':''}`}><div className={`${styles.stack} pb-6 pt-4 lg:pt-8`}>
    {error?<p className={`${c.card} text-sm`} role="alert">{error} {retry}</p>:!record?<p className={`${c.card} ${styles.empty} text-sm`} role="status">記録をひらいています…</p>:<>
      {readError&&<p className={`${c.card} text-sm`}>既読状態を保存できませんでした。{retry}</p>}
      {record.snapshot.historical&&<p className={`${c.card} text-sm`}>残っている履歴からまとめた記録です。当時のCP進捗・復習待ち・完了セクション数など、復元できない情報は表示していません。</p>}
      {weekly?<WeeklyReportView facts={weekly.facts} savedNarrative={weekly.narrative} studyTime={formatStudyTime(record.snapshot.metrics.seconds)} studyTimeNote={studyTimeNote(record.snapshot.metrics)}/>:<Section title={record.record_type==='weekly'?'この週の歩み':'この日の歩み'}>
        <JournalMetrics metrics={record.snapshot.metrics} weekly={record.record_type==='weekly'}/>
        <p className={styles.comment}>{record.narrative?.summary??record.snapshot.comment}</p>
        {record.snapshot.checkpoint&&<><ul className={styles.list}>{record.snapshot.checkpoint.skills.map(s=><li key={s}>{s}</li>)}</ul><p className={styles.comment}>{record.snapshot.metrics.completedTopics!==null?`${record.snapshot.metrics.completedTopics}セクションを学習しました。`:''}{record.snapshot.checkpoint.next?`次は${record.snapshot.checkpoint.next}へ。ここまでの学びを次の範囲につなげていきましょう。`:'ここまでの学びを振り返りながら、理解を確かめていきましょう。'}</p></>}
      </Section>}
      {!record.finalized_at&&<p className={c.footnote}>今日の記録は集計中です。追加の学習が反映されます。</p>}
      {f&&<div className={weekly?styles.sections:styles.stack}>
        <Section title="分野別の取り組み"><dl className={`${c.growthStats} ${styles.metrics}`}>{f.fieldShare.map(field=><div key={field.field}><dt>{field.label}</dt><dd><span className={c.statNum}>{field.answered}</span>問</dd></div>)}</dl></Section>
        <Section title="理解の変化・強み">{f.masteryChanges.length?<ul className={styles.list}>{f.masteryChanges.map(m=><li key={m.topicId}>{m.title}：理解度 {m.before} → {m.after}</li>)}</ul>:<p className={c.note}>比較できるトピックの記録がまだありません。</p>}<p className={c.note}>以前間違えた問題のうち、{f.recovered.questionCount}問に正解できました。</p></Section>
        {f.weakSpots.length>0&&<Section title="次に確かめたいところ"><ul className={styles.list}>{f.weakSpots.map(w=><li key={w.topicId}>{w.title}：{w.answered}問中{w.misses}問でつまずきました。解説を確認し、時間をあけてもう一度確かめてみましょう。</li>)}</ul></Section>}
        {record.snapshot.comparison&&<Section title="過去の自分との比較"><p className={styles.comparison}><small>{record.snapshot.comparison.label}（正答率）</small><span>{record.snapshot.comparison.before}% <span aria-hidden>→</span> {record.snapshot.comparison.after}%</span></p></Section>}
        {!record.snapshot.historical&&<Section title="この時点の学習進捗"><dl className={`${c.growthStats} ${styles.metrics}`}>
          <div><dt>学習済み</dt><dd><span className={c.statNum}>{f.cumulative.completedTopics}</span>セクション</dd></div>
          <div><dt>累計回答</dt><dd><span className={c.statNum}>{f.cumulative.totalAnswered}</span>問</dd></div>
          <div><dt>CP達成条件</dt><dd><span className={c.statNum}>{f.checkpoint.earnedRequired}</span>/ {f.checkpoint.totalRequired}</dd></div>
        </dl><p className={c.footnote}>{f.checkpoint.label}まで、あと{Math.max(0,f.checkpoint.totalRequired-f.checkpoint.earnedRequired)}件</p></Section>}
      </div>}
      {['pending','retry'].includes(record.narrative_status)&&record.finalized_at&&<p className={c.footnote}>学習データからの振り返りを表示しています。AIの文章は同じ記録をもとに準備中です。</p>}
    </>}
  </div>{weekly&&<WeeklyReportActions facts={weekly.facts}/>}</div></main>;
}
