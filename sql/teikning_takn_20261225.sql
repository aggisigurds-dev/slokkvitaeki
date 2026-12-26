-- teikning_takn (25.12.2026, Agnar: „hvað margar hæðir sýna einhver slökkvitæki/brunaslöngutákn“, „bara í orginal teikningu“).
-- Ein röð á hæð: sýnir UPPRUNALEGA blaðið slökkvitæki / brunaslöngu? Merkin sem við setjum sjálf eru ekki talin.
-- true = tákn séð á hæðinni · false = blaðið lesið, ekkert tákn · null = ómælt (blað vantar eða ólæsilegt).
-- Lesturinn gildir aðeins um image_url sem var lesin. Prófíllinn (534) les þetta fyrir bláa ljósið á „Teikningar“.
-- Starfsfólk les; enginn skrifar úr vafra. Afturköllun: drop table public.teikning_takn;
create table if not exists public.teikning_takn (
  company_id   bigint not null,
  haed_id      text not null,
  image_url    text not null,
  slokkvitaeki boolean,
  slanga       boolean,
  heimild      text not null,
  maelt_at     timestamptz not null default now(),
  primary key (company_id, haed_id)
);
alter table public.teikning_takn enable row level security;
revoke all on public.teikning_takn from anon, authenticated;
grant select on public.teikning_takn to authenticated;
drop policy if exists teikning_takn_lesa on public.teikning_takn;
create policy teikning_takn_lesa on public.teikning_takn for select to authenticated using (true);

-- 26.12.2026 (Agnar: „Geturðu sett einhverjar merkingar einhvers staðar“): hvar táknin standa á blaðinu, fyrir bláu hringina (567).
-- [["sl"|"sg", x, y], …], x og y í tíuþúsundustu af breidd og hæð heila blaðsins. null = staður ekki merktur (táknið er samt á blaðinu).
-- Afturköllun: alter table public.teikning_takn drop column stadir;
alter table public.teikning_takn add column if not exists stadir jsonb;
