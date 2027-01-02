-- 連携済みのアカウントでも、新しい LINE につなぎ直せるようにする。
-- 引数と権限は変えないので、アプリより先に適用しても後に適用してもよい。

-- 変更点: 連携先がすでに LINE とつながっていても受け付ける。替える前の宛先を控えに含める。
create or replace function public.account_link_snapshot(p_target uuid,p_hash text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare src uuid;old_line text;t text;rows jsonb;result jsonb:='{}';begin
 select c.user_id into src from public.account_link_codes c join public.line_users l on l.id=c.user_id
 where code_hash=p_hash and expires_at>now() and l.merged_into is null and l.line_user_id is not null and l.auth_user_id is null;
 if src is null then raise exception 'INVALID_LINK_CODE' using errcode='22023';end if;
 select line_user_id into old_line from public.line_users where id=p_target and auth_user_id is not null and merged_into is null;
 if not found then raise exception 'GOOGLE_ACCOUNT_REQUIRED' using errcode='22023';end if;
 foreach t in array public.account_merge_tables() loop
 execute format('select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),''[]'') from public.%I r where user_id in ($1,$2)',t) into rows using src,p_target;
 result:=result||jsonb_build_object(t,rows);
 end loop;
 return jsonb_build_object('source',src,'target',p_target,'previous_line_user_id',old_line,'tables',result);
end $$;

-- 変更点: 新しい LINE に記録が無いときは、学習データに触れず宛先だけを替える。
-- 統合の手順は合格準備度などの計算結果を消すため、空の LINE をつなぐだけで点が消えていた。
create or replace function public.complete_account_link(p_target uuid,p_hash text,p_snapshot jsonb,p_plan jsonb) returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare src uuid;line_id text;t text;cols text;updates text;pk text;actual jsonb;allowed text[]:=public.account_merge_tables();begin
 set local lock_timeout='5s';
 lock table public.line_users in share row exclusive mode;
 -- Consistent lock order; compare every row again after the locks, not just progress.
 for t in select unnest(allowed) order by 1 loop execute format('lock table public.%I in share row exclusive mode',t);end loop;
 actual:=public.account_link_snapshot(p_target,p_hash);
 if actual is distinct from p_snapshot then raise exception 'ACCOUNT_CHANGED_RETRY';end if;
 src:=(actual->>'source')::uuid;
 if not exists(select 1 from jsonb_each(actual->'tables') e cross join lateral jsonb_array_elements(e.value) r where e.key<>'line_sessions' and (r->>'user_id')::uuid=src) then
  insert into public.account_merge_archive(source_user_id,target_user_id,snapshot) values(src,p_target,jsonb_build_object('kind','line_relink')||(actual-'tables'));
  update public.line_sessions set user_id=p_target where user_id=src;
 else
 if exists(select 1 from public.assessment_sessions where user_id in(src,p_target) and status='in_progress') or
 exists(select 1 from public.exam_readiness_evidence_state where user_id in(src,p_target) and lease_expires_at>now()) then
 raise exception 'FINISH_ACTIVE_SESSION' using errcode='22023';end if;
 if exists(select 1 from jsonb_object_keys(p_plan) k where not(k=any(allowed))) or (select count(*) from jsonb_object_keys(p_plan))<>array_length(allowed,1) then raise exception 'INVALID_PLAN';end if;
 insert into public.account_merge_archive(source_user_id,target_user_id,snapshot) values(src,p_target,p_snapshot);
 -- Demote before moving: the plan elects the earliest combined exposure.
 update public.question_attempts set is_first_attempt=false where user_id in(src,p_target);
 foreach t in array allowed loop
 if t=any(array['exam_readiness_current','exam_readiness_evidence_events','exam_readiness_evidence_state','exam_readiness_recalculation_jobs','exam_readiness_snapshots','integrated_learning_status','plan_adjustment_proposals']) then
   execute format('delete from public.%I where user_id in($1,$2)',t) using src,p_target;
   continue;
 end if;
 if exists(select 1 from jsonb_array_elements(p_plan->t) r where (r->>'user_id')::uuid is distinct from p_target) then raise exception 'INVALID_OWNER';end if;
 select string_agg(format('%I',a.attname),',' order by a.attnum),string_agg(format('%I=excluded.%I',a.attname,a.attname),',' order by a.attnum)
 into cols,updates from pg_attribute a where a.attrelid=format('public.%I',t)::regclass and a.attnum>0 and not a.attisdropped;
 select string_agg(format('%I',a.attname),',' order by k.n) into pk from pg_constraint c cross join lateral unnest(c.conkey) with ordinality k(attnum,n) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum where c.conrelid=format('public.%I',t)::regclass and c.contype='p';
 execute format('insert into public.%I(%s) select %s from jsonb_populate_recordset(null::public.%I,$1) on conflict(%s) do update set %s',t,cols,cols,t,pk,updates) using p_plan->t;
 end loop;
 -- Any unsupported uniqueness conflict aborts before any deletion is committed.
 foreach t in array allowed loop execute format('delete from public.%I where user_id=$1',t) using src;end loop;
 end if;
 select line_user_id into line_id from public.line_users where id=src;
 update public.line_users set line_user_id=null,merged_into=p_target,updated_at=now() where id=src;
 update public.line_users set line_user_id=line_id,updated_at=now() where id=p_target;
 delete from public.account_link_codes where user_id in(src,p_target);
 return p_target;
end $$;
