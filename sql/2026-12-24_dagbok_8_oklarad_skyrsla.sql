-- Dagbók 8 (24.12.2026): sjötta „Ókláruð"-reglan úr planinu — skýrsla til en enginn reikningur finnst.
-- Aðeins skýrslur sem appið bjó til eftir 04.05.2026 (eldri reikningar búa í Stólpa og sjást ekki hér). Þröskuldur:
-- app_kv 'dagbok_throskuldar' → skyrsla_dagar (sjálfgefið 14). Reglur 1–5 eru óbreyttar.
create or replace function public.dagbok_oklarad()
 returns table(regla text, heiti text, tafla text, rod_id text, fyrirtaeki_id bigint, felag_nafn text, lysing text, dagar integer, sidan timestamp with time zone)
 language plpgsql stable security definer set search_path to 'public'
as $function$
declare t jsonb; vd int; td int; id_ int; rd int; dd int; sd int; ar text;
begin
  if coalesce(auth.jwt() ->> 'rola', '') <> 'Admin' and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    return;
  end if;
  select value into t from public.app_kv where key = 'dagbok_throskuldar';
  vd := coalesce((t->>'verkstaedi_dagar')::int, 7); td := coalesce((t->>'tilbod_dagar')::int, 7);
  id_ := coalesce((t->>'i_vinnslu_dagar')::int, 3); rd := coalesce((t->>'reikningur_dagar')::int, 7); dd := coalesce((t->>'dagskra_dagar')::int, 0);
  sd := coalesce((t->>'skyrsla_dagar')::int, 14); ar := extract(year from now() at time zone 'Atlantic/Reykjavik')::text;

  return query
  select 'verkstaedi'::text, 'Tæki á verkstæði, ekki afhent'::text, 'verkbeidnir'::text, v.id::text, null::bigint, v.customer,
         ('Verkbeiðni ' || coalesce(v.num::text, v.id::text) || ' (' || coalesce(v.customer,'?') || ') er enn „' || v.status || '“')::text,
         floor(extract(epoch from now() - v.created_at) / 86400)::int, v.created_at
  from public.verkbeidnir v where v.status in ('received','ready') and v.created_at < now() - make_interval(days => vd)
  union all
  select 'tilbod', 'Tilboð án svars', 'tilbod', b.id::text, b.company_id, b.company_nafn,
         'Tilboð ' || coalesce(b.num::text, b.id::text) || ' á ' || coalesce(b.company_nafn,'?') || ' er enn „' || b.status || '“' || coalesce(' — ' || round(b.samtals)::text || ' kr', ''),
         floor(extract(epoch from now() - b.created_at) / 86400)::int, b.created_at
  from public.tilbod b where b.status in ('draft','sent') and b.created_at < now() - make_interval(days => td)
  union all
  select 'i_vinnslu', 'Mál í vinnslu án lokunar', 'thjonustubeidni', m.id::text, m.fyrirtaeki_id, m.customer_nafn,
         'Mál #' || m.id || ' „' || left(coalesce(m.title,''), 80) || '“ hefur verið í vinnslu síðan ' || to_char(m.updated_at, 'DD.MM'),
         floor(extract(epoch from now() - m.updated_at) / 86400)::int, m.updated_at
  from public.thjonustubeidni m where m.status = 'i_vinnslu' and m.deleted_at is null and m.updated_at < now() - make_interval(days => id_)
  union all
  select 'reikningur', 'Reikningur án kröfu eða greiðslu', 'solur', s.id::text, f.id, s.customer_nafn,
         'Reikningur ' || coalesce(s.num::text, s.id::text) || ' á ' || coalesce(s.customer_nafn,'?') || ' — engin krafa, greiðsla né bókhaldsfærsla skráð' || coalesce(' (' || round(s.samtals)::text || ' kr)', ''),
         floor(extract(epoch from now() - s.created_at) / 86400)::int, s.created_at
  from public.solur s left join public.fyrirtaeki f on f.id::text = s.customer_id::text
  where s.status = 'final' and coalesce(s.is_credit, false) = false and s.credit_of is null and s.kredit_a is null
    and s.paid_at is null and s.krafa_sent_at is null and s.krafa_sendir_at is null and s.dk_invoice_id is null and s.invoiced_at is null
    and coalesce(s.hidden, false) = false and coalesce(s.source, '') <> 'pos' and s.created_at < now() - make_interval(days => rd)
  union all
  select 'dagskra', 'Dagskrárliður í fortíð', 'dagskra', d.id::text, null::bigint, d.client,
         'Dagskrá ' || d.date::text || ': ' || coalesce(d.client, '?') || ' er enn „' || coalesce(d.status, '?') || '“',
         ((now() at time zone 'Atlantic/Reykjavik')::date - d.date::date)::int, d.date::date::timestamptz
  from public.dagskra d where d.date::date < (now() at time zone 'Atlantic/Reykjavik')::date - dd
  union all
  select 'skyrsla', 'Skýrsla til, reikningur finnst ekki', 'customer_documents', k.doc_id::text, k.fid, k.nafn,
         'Úttektarskýrsla ' || to_char(k.dags, 'DD.MM') || ' á ' || k.nafn || ' — enginn reikningur ' || ar || ' finnst í appinu',
         ((now() at time zone 'Atlantic/Reykjavik')::date - k.dags)::int, k.dags::timestamptz
  from (
    select f.id::bigint as fid, f.nafn, f.kennitala, f.customer_base_id as base, max(c.id) as doc_id,
           min(coalesce(c.doc_date, c.created_at::date))::date as dags
    from public.customer_documents c
    join public.fyrirtaeki f on f.id = c.fyrirtaeki_id and f.deleted_at is null
    where c.doc_type = 'uttektarskyrsla' and c.source = 'app' and coalesce(c.is_duplicate, false) = false
      and c.year::text = ar and coalesce(c.doc_date, c.created_at::date) >= date '2026-05-04'
    group by f.id, f.nafn, f.kennitala, f.customer_base_id
  ) k
  where k.dags < (now() at time zone 'Atlantic/Reykjavik')::date - sd
    and not exists (select 1 from public.solur s left join public.fyrirtaeki g on g.id::text = s.customer_id::text
                     where extract(year from s.created_at)::text = ar and coalesce(s.status, '') <> 'void' and coalesce(s.is_credit, false) = false
                       and (s.customer_id::text = k.fid::text
                            or (coalesce(k.kennitala, '') not in ('', '999999-9999') and g.kennitala = k.kennitala)))
    and not exists (select 1 from public.customer_documents r
                     where r.doc_type = 'reikningur' and r.year::text = ar
                       and (r.fyrirtaeki_id = k.fid or (k.base is not null and r.customer_base_id = k.base)))
  order by 8 desc;
end $function$;
