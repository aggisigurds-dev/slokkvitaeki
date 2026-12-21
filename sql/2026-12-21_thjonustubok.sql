-- Þjónustubók — stafræn útgáfa af lögbundnu þjónustubókinni (21.12.2026)
--
-- Agnar: „Mátt setja Þjónustubókar formin þarna inn sem ég get fyllt inn og síðan vistað/tengt
-- fyrirtæki við svo ég geti líka haft stafræna útgáfu á hvert félag ... setja inn á brunakerfin,
-- slökkvikerfin, úðakerfin. og að maður geti síðan opnað þjónustubókina inn á hverju fyrirtæki
-- og getað prentað hana aftur út."
--
-- Þrjár kerfistegundir, kóðar úr EXISTING taxonomíu (v_thjonusta_stada.kerfi, GAGNALIKAN.md) —
-- ekki ný orð fundin upp:
--   'brunavidvorunarkerfi'  → UI-heiti "Brunakerfi"    (brunaviðvörunarkerfi, Dolph Lundgren)
--   'slokkvikerfi_eldhus'   → UI-heiti "Slökkvikerfi"  (slökkvikerfi í eldhúsháfi, Wesley Snipes)
--   'vatnsudakerfi'         → UI-heiti "Úðakerfi"      (vatnsúðakerfi / sprinkler, Terry Crews)
-- ATH: ein bakgrunns-athugasemd kallaði sprinkler-kerfið sjálft „Slökkvikerfi" — það stangast á við
-- þessa, þegar staðfestu, taxonomíu (slokkvikerfi_eldhus = eldhúsháfakæfikerfi, ekki sprinkler).
-- Verði þetta misskilið er þetta einfalt að leiðrétta: ein breyting á UI-heitinu í 584-thjonustubok.js,
-- CHECK-gildin sjálf (kóðarnir) þurfa ekki að breytast því þau eru þegar rótgróin annars staðar í kerfinu.
--
-- Heimilisfang/kennitala eru EKKI tvítekin hér — þau eru lesin beint af `fyrirtaeki` (sjá 584).
-- `fyrirtaeki_id` er lykillinn, ALDREI kennitala (RAFKERFI.md kafli 10).
--
-- thjonustubok        — haus, EIN röð per (fyrirtæki, kerfi): kerfisupplýsingar sem jsonb
--                        (þjónustuaðili, símar, fjargæsla, staður kerfis, stöðvar[], annar
--                        búnaður[], aðrar upplýsingar) — sveigjanlegt frjálst form, ekki
--                        normalíserað í fleiri töflur, því innihaldið er ólíkt eftir kerfi.
-- thjonustubok_faerslur — þjónustu- og atvikaskráin: Dags. | Viðvörun/þjónusta | Kvittun.
--                        Mjúk eyðing (`eytt`) — aldrei DELETE-heimild til biðlarans.
-- thjonustubok_leidbeiningar — safn af stuttum notkunarleiðbeiningum fyrir stöðvargerðir
--                        (Junior/Global Fire, Esser, Zeta, Bosch …), lyklað á stöðvargerð-heiti
--                        svo þjónustubókin geti sýnt rétta leiðbeiningu út frá "Model heiti" á
--                        kerfinu. Autt borð er eðlilegt — Agnar/teymið bætir við eftir hendinni.
--
-- Fylgir reglu annarra taflna sem biðlarinn les/skrifar beint (samkeppnisverd, sala_geymd o.fl.):
-- RLS af, grant select+insert+update til anon/authenticated. Engin DELETE-heimild — mjúk eyðing.
-- Enginn harður FK á fyrirtaeki (RLS læsir anon úti af þeirri töflu) — sami háttur og önnur borð
-- sem lyklast á fyrirtaeki_id í þessu kerfi.

create table if not exists public.thjonustubok (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  fyrirtaeki_id     integer not null,
  kerfi             text not null check (kerfi in ('brunavidvorunarkerfi','slokkvikerfi_eldhus','vatnsudakerfi')),
  kerfisupplysingar jsonb not null default '{}'::jsonb,
  athugasemdir      text not null default '',
  unique (fyrirtaeki_id, kerfi)
);

comment on table public.thjonustubok is 'Þjónustubók (lögbundið skjal, HMS 6.038 / byggrgl. 9.4.2) — haus per fyrirtæki og kerfi. UI: js/patches/584-thjonustubok.js.';
comment on column public.thjonustubok.kerfi is 'brunavidvorunarkerfi | slokkvikerfi_eldhus | vatnsudakerfi — sömu kóðar og v_thjonusta_stada.kerfi.';
comment on column public.thjonustubok.kerfisupplysingar is 'jsonb: {thjonustuadili, simi1, simi2, fjargaesla, stadur_kerfis, stodvar:[{nr,stjornstod,fjoldi_slaufa,model,stadsetning}], annar_bunadur:[{tegund,fjoldi,ath}], adrar_upplysingar}.';

create table if not exists public.thjonustubok_faerslur (
  id          bigint generated always as identity primary key,
  bok_id      uuid not null references public.thjonustubok(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  eytt        boolean not null default false,
  dags        date not null default current_date,
  lysing      text not null default '',
  kvittun     text not null default ''
);

comment on table public.thjonustubok_faerslur is 'Þjónustu- og atvikaskrá þjónustubókarinnar: Dags. | Viðvörun/þjónusta | Kvittun. Mjúk eyðing (eytt), engin DELETE-heimild.';

create index if not exists thjonustubok_faerslur_bok_idx on public.thjonustubok_faerslur (bok_id, dags);

create table if not exists public.thjonustubok_leidbeiningar (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  stodvargerd     text not null unique,
  framleidandi    text not null default '',
  virkja_hnappa   text not null default '',
  vidbrogd_eld    text not null default '',
  vidbrogd_bilun  text not null default '',
  heimild         text not null default ''
);

comment on table public.thjonustubok_leidbeiningar is 'Stutt notkunarleiðbeining per stöðvargerð (t.d. "Junior – Global Fire"), sótt á þjónustubókarskjánum út frá "Model heiti" stöðvarinnar. Autt borð er eðlilegt.';
comment on column public.thjonustubok_leidbeiningar.heimild is 'Hvaðan leiðbeiningin kom (t.d. "Ljósmynd af bók Global Fire, send af Agnari 21.12.2026") — svo enginn skáldi efni seinna.';

alter table public.thjonustubok disable row level security;
alter table public.thjonustubok_faerslur disable row level security;
alter table public.thjonustubok_leidbeiningar disable row level security;
grant select, insert, update on public.thjonustubok to anon, authenticated;
grant select, insert, update on public.thjonustubok_faerslur to anon, authenticated;
grant select, insert, update on public.thjonustubok_leidbeiningar to anon, authenticated;

-- Staðfest Junior/Global Fire-leiðbeining — orðrétt af mynd sem Agnar sendi (21.12.2026), EINA
-- stöðvargerðin sem er staðfest. Ekki bæta við fleiri gerðum án heimildar — autt er réttara en gisk.
insert into public.thjonustubok_leidbeiningar (stodvargerd, framleidandi, virkja_hnappa, vidbrogd_eld, vidbrogd_bilun, heimild)
values (
  'Junior – Global Fire', 'Global Fire',
  E'Ýtið á Enter og ör upp 5x (↑↑↑↑↑) og aftur á Enter. Þrýstið á ESC til að sjá aftur skilaboð á skjá.',
  E'• Virkið hnappa á stöð með því að ýta á Enter og 5x á ↑ og svo aftur á Enter. Ýtið á ESC til að fá aftur fram upplýsingar um brunaboðið.\n• Ýtið á Stöðva bjöllur til að stöðva hringingu brunabjallna.\n• Lesið staðsetningu brunaboðanna á skjánum og berið saman við yfirlitsmynd sem á að vera við brunastöðina.\n• Farið að upptökum brunaboðanna og athugið hvað setti þau í gang.\n• Ef um er að ræða falsboð eða minni háttar atvik sem hægt er að afgreiða strax, þá ýtið á Endursetja hnappinn.\n• Ef um er að ræða bruna og rýma þarf húsið, ýtið á Stöðva bjöllur hnappinn aftur til að setja bjöllur aftur í gang. Hvetjið alla til að rýma húsið strax og hringið á slökkvilið í neyðarsímanúmer 112.',
  E'• Virkið hnappa á stöð með því að ýta á Enter og 5x á ↑ og svo aftur á Enter. Ýtið á ESC til að fá aftur fram upplýsingar um bilunarboðið.\n• Lesið staðsetningu bilunarboðanna á skjánum og berið saman við yfirlitsmynd sem á að vera við brunastöðina.\n• Farið að upptökum bilunarboðanna og athugið hvað olli þeim.\n• Ef bilunin hefur verið löguð, þá ýtið á Endursetja hnappinn.\n• Pantið viðgerðarþjónustu ef þörf krefur.',
  'Ljósmynd af þjónustubók Global Fire (Junior-stöð), send af Agnari 21.12.2026 — Fiskislóð 41 er dæmi um kúnna með þessa stöðvargerð.'
)
on conflict (stodvargerd) do nothing;

-- ───────────────────────────── AFTURKÖLLUN (keyra handvirkt ef þarf að taka þetta til baka) ─────────────────────────────
-- drop table if exists public.thjonustubok_faerslur;
-- drop table if exists public.thjonustubok_leidbeiningar;
-- drop table if exists public.thjonustubok;
