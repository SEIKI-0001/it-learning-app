'use client';
import Link from 'next/link';
import {useEffect,useRef} from 'react';
import Icon from '@/components/ui/Icon';
import type {JournalRecord,JournalSnapshot} from '@/lib/journal/model';
import c from '@/components/progress/progressCompact.module.css';
import styles from './journal.module.css';

export function formatJournalDate(date:string):string { const [y,m,d]=date.split('-').map(Number);return `${y}.${m}.${d}`; }

export function formatStudyTime(seconds:number|null):string {
  if(seconds===null)return '未計測';
  const minutes=Math.floor(seconds/60);
  return minutes<1?'1分未満':minutes>=60?`${Math.floor(minutes/60)}時間${minutes%60}分`:`${minutes}分`;
}

/** 一部の時間が測れていないときの断り書き。すべて測れている・まったく無いときは出さない。 */
export function studyTimeNote(m:JournalSnapshot['metrics']):string|undefined {
  return m.unmeasured>0&&m.seconds!==null?'時間は記録された分のみ（一部未計測）':undefined;
}

export function JournalMetrics({metrics:m,weekly=false}:{metrics:JournalSnapshot['metrics'];weekly?:boolean}) {
  const values:{label:string;value:string;unit?:string}[]=[
    {label:'学習時間',value:formatStudyTime(m.seconds)},
    {label:'回答数',value:String(m.answered),unit:'問'},
    {label:'正答率',value:m.accuracy===null?'—':String(m.accuracy),unit:m.accuracy===null?'':'%'},
  ];
  if(weekly)values.push({label:'学習日数',value:String(m.daysStudied),unit:'日'});
  const note=studyTimeNote(m);
  return <>
    <dl className={`${c.growthStats} ${styles.metrics}`} data-columns={values.length}>
      {values.map(v=><div key={v.label}><dt>{v.label}</dt><dd><span className={`${c.statNum} ${v.value.length>3?styles.smallValue:''}`}>{v.value}</span>{v.unit}</dd></div>)}
    </dl>
    {note&&<p className={c.footnote}>{note}</p>}
  </>;
}

function JournalCard({record:r}:{record:JournalRecord}) {
  const weekly=r.record_type==='weekly',cp=r.record_type==='checkpoint',unread=weekly&&!r.first_viewed_at;
  const card=useRef<HTMLLIElement>(null);
  useEffect(()=>{
    if(!cp||Date.now()-Date.parse(r.created_at)>86400000)return;
    try {const key=`journal-cp-seen:${r.id}`;if(!sessionStorage.getItem(key)){card.current?.classList.add(styles.reveal);sessionStorage.setItem(key,'1');}}catch{/* Animation is optional. */}
  },[cp,r.id,r.created_at]);
  return <li ref={card} className={`${styles.entry} ${weekly?styles.weekly:cp?styles.checkpoint:''} ${unread?styles.unread:''}`}>
    <span aria-hidden className={styles.marker}/>
    <Link href={`/journal/${r.id}`} className={`${c.card} ${styles.card}`}>
      <div className={styles.cardHeading}>
        <time className={styles.date} dateTime={r.period_end}>{weekly?`${formatJournalDate(r.period_start)} – ${formatJournalDate(r.period_end).slice(5)}`:formatJournalDate(r.period_end)}</time>
        <span className={c.chip} data-tone={weekly?'ok':cp?'good':undefined}>{weekly?'週間レポート':cp?`${r.snapshot.checkpoint?.label??'CHECKPOINT'} 突破`:'今日の記録'}</span>
        {unread&&<span className={styles.new}>NEW</span>}
      </div>
      {!cp&&<JournalMetrics metrics={r.snapshot.metrics} weekly={weekly}/>}
      <p className={styles.comment}>{r.narrative?.summary??r.snapshot.comment}</p>
      {r.snapshot.comparison&&<p className={styles.comparison}><small>{r.snapshot.comparison.label}</small><span>{r.snapshot.comparison.before}% <span aria-hidden>→</span> {r.snapshot.comparison.after}%</span></p>}
      {!r.finalized_at&&<p className={c.footnote}>集計中 · 今日の学習が加わります</p>}
      <span className={styles.cardFooter}>{unread?'レポートを見る':'詳細を見る'}<Icon name="chevron-right"/></span>
    </Link>
  </li>;
}

export default function JournalTimeline({records}:{records:JournalRecord[]}) {return <ol className={styles.timeline} aria-label="学習の歩み">{records.map(r=><JournalCard key={r.id} record={r}/>)}</ol>;}
