-- v_kunni_netfong eins og hún er í grunninum 17.12.2026 (netfangareiturinn klofinn þegar félag á fleiri en eitt netfang).
-- Skráð hér svo eldri skrá (16.10) sé ekki keyrð aftur og taki lagfæringuna til baka.
create or replace view public.v_kunni_netfong as
with okkar_kassar as (
  select distinct lower(btrim(email_digest.account)) as addr from email_digest where email_digest.account like '%@%'
), adr as (
  select fyrirtaeki.customer_base_id as bid, rtrim(n.addr, '.') as addr, true as adal
    from fyrirtaeki cross join lateral regexp_split_to_table(lower(btrim(fyrirtaeki.netfang)), '[,;/<>()\s]+') n(addr)
   where n.addr <> '' and fyrirtaeki.deleted_at is null and fyrirtaeki.customer_base_id is not null
     and fyrirtaeki.netfang is not null and fyrirtaeki.netfang like '%@%'
  union
  select customers_base.id, rtrim(n.addr, '.'), true
    from customers_base cross join lateral regexp_split_to_table(lower(btrim(customers_base.netfang)), '[,;/<>()\s]+') n(addr)
   where customers_base.netfang like '%@%' and n.addr <> ''
  union
  select customers_base.id, rtrim(n.addr, '.'), true
    from customers_base cross join lateral regexp_split_to_table(lower(btrim(customers_base.contact_email)), '[,;/<>()\s]+') n(addr)
   where customers_base.contact_email like '%@%' and n.addr <> ''
  union
  select cb.id, lower(btrim(cc.netfang)), false
    from charlize_contacts cc
    join customers_base cb on regexp_replace(cb.kennitala, '\D', '', 'g') = regexp_replace(cc.kennitala, '\D', '', 'g')
   where cc.kennitala is not null and cc.status = 'approved' and cc.netfang like '%@%'
), hreint as (
  select adr.bid, adr.addr, split_part(adr.addr, '@', 2) as dom, adr.adal
    from adr
   where adr.addr ~ '^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$'
     and not (adr.addr in (select okkar_kassar.addr from okkar_kassar))
     and not (split_part(adr.addr, '@', 2) in (select v_okkar_len.dom from v_okkar_len))
     and (adr.adal
          or split_part(adr.addr, '@', 1) like '%+%'
          or not (exists (select 1 from umsjonar_len u where lower(u.len) = split_part(adr.addr, '@', 2)))
             and not (exists (select 1 from v_thjonustulen t where t.dom = split_part(adr.addr, '@', 2))))
), addr_val as (
  select h.bid, h.addr
    from hreint h
   where h.adal or not (exists (select 1 from hreint h2 where h2.addr = h.addr and h2.adal))
)
select addr_val.addr as lykill, 'addr'::text as via, min(addr_val.bid) as customer_base_id
  from addr_val
 group by addr_val.addr
having count(distinct addr_val.bid) = 1
union all
select hreint.dom as lykill, 'len'::text as via, min(hreint.bid) as customer_base_id
  from hreint
 where hreint.adal
   and not (hreint.dom in (select v_frilen.dom from v_frilen))
   and not (hreint.dom in (select v_thjonustulen.dom from v_thjonustulen))
 group by hreint.dom
having count(distinct hreint.bid) = 1;
