-- Anastasia — póstsvör til viðskiptavina (12.12.2026). Agnar: „lærir að þekkja hvað liggur á að svara, að ég geti kennt
-- hvernig eigi að svara, hvaða verkferli fari í gang við hvern flokk".
-- Fjórar töflur, allt GÖGN (nýr flokkur = ný röð, ekki nýr kóði). RLS á, engar reglur: aðeins /api/anastasia (þjónustulykill).
-- AFTURKÖLLUN: drop table anastasia_postar, anastasia_kennsla, anastasia_ekki_kunnar, anastasia_flokkar;

create table if not exists public.anastasia_flokkar (
  lykill      text primary key,
  heiti       text not null,
  lysing      text,
  rod         int  not null default 100,
  liggur_a    text not null default 'venjulegt' check (liggur_a in ('strax','i_dag','venjulegt','ma_bida')),
  svara       boolean not null default true,          -- false = þarf yfirleitt ekkert svar
  monstur     jsonb not null default '{}'::jsonb,     -- { ord:[…] } lágstafa stofnar sem leitað er að í efni + texta
  verkferli   jsonb not null default '[]'::jsonb,     -- [ "skref 1", "skref 2", … ]
  svarsnid    text,                                   -- hvernig svarið er sett upp
  agent       text,                                   -- sérfræðingurinn sem á verkið á bak við svarið
  virkur      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.anastasia_kennsla (
  id              bigserial primary key,
  flokkur         text references public.anastasia_flokkar(lykill) on update cascade,   -- null = gildir um öll svör
  regla           text not null,                      -- orð Agnars, orðrétt
  daemi_digest_id bigint,                             -- pósturinn sem kennslan spratt af
  kennt_af        text,
  kennt_at        timestamptz not null default now(),
  virk            boolean not null default true
);
create index if not exists anastasia_kennsla_flokkur on public.anastasia_kennsla (flokkur) where virk;

create table if not exists public.anastasia_ekki_kunnar (
  lykill    text primary key,                         -- netfang eða lén, lágstafir
  astaeda   text,
  kennt_af  text,
  kennt_at  timestamptz not null default now()
);

create table if not exists public.anastasia_postar (
  digest_id   bigint primary key,                     -- email_digest.id
  flokkur     text references public.anastasia_flokkar(lykill) on update cascade,       -- leiðrétting Agnars á flokkun
  liggur_a    text check (liggur_a in ('strax','i_dag','venjulegt','ma_bida')),
  stada       text not null default 'bidur' check (stada in ('bidur','svarad','sleppt','ekki_kunni')),
  drog        text,                                   -- drög að svari þegar þau sendast ekki úr Afgreiðslu
  athugasemd  text,
  updated_by  text,
  updated_at  timestamptz not null default now()
);

alter table public.anastasia_flokkar     enable row level security;
alter table public.anastasia_kennsla     enable row level security;
alter table public.anastasia_ekki_kunnar enable row level security;
alter table public.anastasia_postar      enable row level security;
revoke all on public.anastasia_flokkar, public.anastasia_kennsla, public.anastasia_ekki_kunnar, public.anastasia_postar from anon, authenticated;

-- Flokkarnir: lesnir úr innkomnum pósti hólfanna fimm 31.10.–12.12.2026 (um 770 póstar í INBOX).
insert into public.anastasia_flokkar (lykill, heiti, lysing, rod, liggur_a, svara, monstur, verkferli, svarsnid, agent) values
('kvortun', 'Kvörtun eða óánægja', 'Kúnni er ósáttur við þjónustu, verk eða samskipti.', 10, 'strax', true,
 '{"ord":["kvört","óánægð","ósátt","ekki sátt","vonbrigð","óásættanleg","hefur enginn komið","aldrei komið","ítrekað reynt","lögfræðing"]}',
 '["Lesa allan þráðinn og finna hvað gerðist (heimsókn, reikningur, loforð)","Mæla staðreyndirnar í kerfinu áður en svarað er","Drög: viðurkenna erindið, segja hvað verður gert og hvenær","Agnar les og sendir sjálfur — fer aldrei sjálfkrafa"]',
 'Stutt og hlýtt. Ekki afsaka það sem er ómælt, ekki lofa dagsetningu sem er ekki bókuð.', 'fyrirtaeki'),
('reikningur_spurt', 'Spurt um reikning: fyrir hvað er hann?', 'Kúnni sér reikning eða kröfu og kannast ekki við hann, eða spyr hvað hann er fyrir.', 20, 'i_dag', true,
 '{"ord":["fyrir hvað er","hvað er þessi reikning","hvaða reikning","könnumst ekki við","kannast ekki við","kannast ekki","skýringu á reikning","útskýra reikning","hvers vegna reikning","af hverju reikning","reikningur frá ykkur"]}',
 '["Finna reikninginn: sölukerfið (solur) og eldri skjöl (customer_documents), eftir kt, upphæð og R-númeri","Athuga hvort greiðandinn er réttur (kt í póstinum á móti kt reikningsins)","Drög: hvað þetta er (árleg þjónusta slökkvitækja …), einn punktur á hvern lið, reikningurinn fylgir sem PDF","Sé greiðandinn rangur: fer í flokkinn „Önnur kennitala“ og sala-reikningar undirbýr kredit og nýjan reikning"]',
 'Stutt málsgrein, einn punktur á hvern lið reikningsins, svo „Reikningurinn R-… (… kr) fylgir hér með.“ Aldrei segja að reikningur finnist ekki.', 'sala-reikningar'),
('reikningur_afrit', 'Finna og senda reikning eða afrit', 'Beðið um reikning, afrit af reikningi eða reikning sem vantar í bókhaldið.', 30, 'i_dag', true,
 '{"ord":["afrit af reikn","afrit reikn","afriti af reikn","senda reikning","sent reikning","senda mér reikning","vantar reikning","vanti reikning","vantar mig reikning","fá reikning","fengið reikning","reikning no","reikning nr","copy of the invoice","send the invoice","invoice copy"]}',
 '["Finna reikninginn (solur + customer_documents) eftir kt, upphæð, dagsetningu eða R-númeri","Sækja PDF og hengja við drögin","Drög: ein lína um hvað reikningurinn er, „Reikningurinn R-… fylgir hér með.“","Finnist hann ekki: segja Agnari það, ekki kúnnanum"]',
 'Mjög stutt. Reikningurinn fylgir sem viðhengi; drög án viðhengis segja ekki „meðfylgjandi“.', 'sala-reikningar'),
('hreyfingarlisti', 'Hreyfingarlisti eða viðskiptayfirlit', 'Beðið um yfirlit yfir reikninga og greiðslur, stöðu eða að gera upp.', 40, 'i_dag', true,
 '{"ord":["hreyfingarlist","hreyfingalist","viðskiptayfirlit","viðskiptamannayfirlit","reikningsyfirlit","yfirlit yfir reikning","yfirlit yfir viðskipti","stöðulist","stöðuyfirlit","gera upp","statement of account","account statement"]}',
 '["Finna félagið (kt) og opna Hreyfingarlista þess (#hreyfingarlisti)","Velja tímabilið sem beðið er um; annars árið í ár","Sækja listann sem PDF og hengja við","Drög: tímabil, staða í lok þess, listinn fylgir"]',
 'Stutt. Nefna tímabilið og stöðuna; ekkert annað.', 'sala-reikningar'),
('onnur_kennitala', 'Reikningur á aðra kennitölu eða greiðanda', 'Reikningur fór á rangan greiðanda, eða kúnni gefur upp nýja kennitölu eða reikningsupplýsingar.', 50, 'i_dag', true,
 '{"ord":["aðra kennitölu","annarri kennitölu","rétt kennitala","röng kennitala","vitlaus kennitala","ranga kennitölu","rangur greiðandi","rangan greiðanda","réttur greiðandi","á kennitölu","billing details","billing information","invoice should be","reikningurinn á að fara","reikningar eiga að fara","senda reikninginn á","veistu kennitöluna","erum fyrirtækið"]}',
 '["Finna reikninginn og bera kt hans saman við kt í póstinum","Athuga að nýi greiðandinn sé til í kúnnaskránni (kunnaskra); annars stofna hann","sala-reikningar undirbýr kredit á gamla og nýjan reikning á rétta kt — Agnar samþykkir, þetta eru peningar","Drög: staðfesta breytinguna, nýr reikningur fylgir þegar hann er til"]',
 'Staðfesta hvað breytist og á hvaða kennitölu. Ekki senda fyrr en nýi reikningurinn er til.', 'sala-reikningar'),
('greidsla_krafa', 'Greiðsla, eindagi eða krafa', 'Spurt um kröfu, eindaga, greiðslu sem er farin, tvígreiðslu, inneign eða endurgreiðslu.', 60, 'i_dag', true,
 '{"ord":["eindag","innheimt","kröfu","krafan","búin að greiða","búinn að greiða","búið að greiða","greiddum","greiddi","millifær","tvígreit","tvisvar","endurgreið","inneign","fella niður","greiðslufrest","er með greiðslu","already paid"]}',
 '["rukkari mælir stöðuna: krafa í banka, greiðsla í Payday, eindagi","Sé greitt: staðfesta og þakka. Sé ógreitt: segja upphæð og eindaga","Niðurfelling, frestur eða endurgreiðsla er ákvörðun Agnars — drögin bíða eftir henni","Drög: staðan í einni línu, svo hvað gerist næst"]',
 'Talan fyrst (upphæð, eindagi, staða). Engin loforð um niðurfellingu nema Agnar hafi ákveðið hana.', 'rukkari'),
('skyrsla_stadfesting', 'Skýrsla, staðfesting eða vottorð', 'Beðið um úttektarskýrslu, staðfestingu á yfirferð eða brunaþéttingum, vottun, gögn fyrir slökkvilið eða HMS.', 70, 'i_dag', true,
 '{"ord":["skýrsl","staðfesting á","staðfestingu á","vottorð","vottun","vottanir","brunavottun","úttektarblað","fyrir slökkvilið","eldvarnaeftirlit","öryggisúttekt","gögn um","tækjalist","inspection report","certificate"]}',
 '["Finna skjalið: Skýrslu-stöð / customer_documents (Slökkvitæki), Staðfesting brunalokana (Brunahólf)","Sé það ekki til: sara (Slökkvitæki) eða skill stadfesting-brunalokana (Brunahólf) útbýr það","Hengja skjalið við drögin","Drög: hvaða skjal fylgir og fyrir hvaða stað og dagsetningu"]',
 'Stutt. Nefna staðinn og dagsetningu úttektar; skjalið fylgir.', 'sara-coworker'),
('boka_skodun', 'Bóka skoðun eða heimsókn', 'Kúnni biður um árlega skoðun, yfirferð tækja, heimsókn eða spyr hvenær komið verður.', 80, 'i_dag', true,
 '{"ord":["skoðun","skodun","yfirfara","fara yfir","yfirferð","inspection","schedule","hvenær komið","hvenær eigið","hvenær getið","varstu komin með","kíkja á","kíkt á","koma og skipta","bóka tíma","tímasetning","árleg þjónust","árlega þjónust"]}',
 '["Finna staðinn í Fyrirtæki í þjónustu og sjá síðustu skoðun og tækjafjölda","Leggja til tíma úr Dagskránni (næsti lausi dagur á svæðinu)","Þegar kúnni staðfestir: bókun í Dagskrá og verk á tæknimann","Drög: tillaga að degi og tíma, hvað verður gert, hver kemur"]',
 'Bjóða einn ákveðinn tíma og einn til vara. Stutt.', 'sara-coworker'),
('pontun_vara', 'Pöntun eða vörukaup', 'Kúnni pantar tæki, skynjara, skilti eða annað, eða spyr hvort vara sé til.', 90, 'i_dag', true,
 '{"ord":["panta","pöntun","pontun","kaupa","þurfum bara","stk","sækja til ykkar","sækja hjá ykkur","eigið þið til","á lager","afhend","senda okkur","order"]}',
 '["Athuga lager og verð í vöruskránni","Sé varan til: staðfesta magn, verð og hvenær má sækja (Helluhraun 10, virka daga 9–17)","Sala skráð í POS þegar sótt er; reikningur fer á kt kúnnans","Drög: magn, verð með vsk, afhending"]',
 'Magn og verð í punktum, svo afhending.', 'sala-reikningar'),
('tilbod_verd', 'Tilboð eða verðfyrirspurn', 'Beðið um tilboð eða verð í tæki, kerfi, þjónustu, leigu eða brunaþéttingar.', 100, 'venjulegt', true,
 '{"ord":["tilboð","tilbod","verðhugmynd","verð í","hvað kostar","geti þið gefið","getið þið gefið","ósk um tilboð","tilboðsbeiðni","tilboðsverk","quote","quotation","proposal","leigja","leiga á"]}',
 '["Greina hvað er beðið um og hvaða kerfi (slökkvitæki, brunaviðvörun, sprinkler, eldhús, brunaþéttingar)","Arnold og Expendables (Dolph / Terry / Wesley / Randy) eða bokari (Brunahólf) reikna tilboðið","Verð og afslættir eru ákvörðun Agnars","Drög: móttaka strax (hvenær tilboðið kemur), svo tilboðið sjálft þegar það er til"]',
 'Fyrst stutt móttökusvar með dagsetningu; tilboðið sjálft fer sem PDF.', 'arnold'),
('samningur_breyting', 'Þjónustusamningur, eigendaskipti eða nýr tengiliður', 'Yfirfærsla eða uppsögn samnings, nýr eigandi, nýr tengiliður eða nýtt netfang fyrir reikninga.', 110, 'venjulegt', true,
 '{"ord":["þjónustusamning","samningur","samninginn","uppsögn","segja upp","yfirfærsla","yfirfæra","nýr eigandi","nýir eigendur","tók við af","tekið við","nýtt netfang","breytt netfang","nýr tengilið","hætt rekstri","selt húsnæðið"]}',
 '["kunnaskra finnur bæði félögin (gamla og nýja) og staðinn","Yfirfærsla: staðurinn færist á nýja kt með thjonusta_setja() — Agnar samþykkir","Uppsögn: skrá dagsetningu og ástæðu; spider-man fær staðinn á endurheimtarlista","Drög: staðfesta hvað breytist og frá hvaða degi"]',
 'Staðfesta breytinguna nákvæmlega (hver, hvar, frá hvaða degi).', 'kunnaskra'),
('verk_brunaholf', 'Verk í gangi: athugasemd, verkfundur eða gögn', 'Verkkaupi eða eftirlit sendir athugasemd, fundargerð, spurningu um mönnun eða biður um gögn í verki Brunahólfs.', 120, 'i_dag', true,
 '{"ord":["verkfund","brunaþétt","brunahólfun","brunahólfa","athugasemd í","athugasemdir","mönnun","mönnuð","teikning","verkáætlun","úttekt á","lokaúttekt","byggingarstjór"]}',
 '["Finna verkið (verkstaður, verkkaupi) og síðustu samskipti","Athugasemd um frágang: verkstjóri skoðar á staðnum; mynd og svar","Beiðni um gögn: Ajour-skýrsla eða Staðfesting brunalokana","Drög: hvað verður gert, hver og hvenær"]',
 'Stutt og áþreifanlegt: hver fer, hvenær, hvað verður lagað.', 'gatakort'),
('takk_ekkert_svar', 'Takk eða staðfesting: þarf yfirleitt ekkert svar', 'Kúnni þakkar, staðfestir tíma eða segir að allt sé í lagi.', 200, 'ma_bida', false,
 '{"ord":["takk fyrir þetta","takk fyrir það","kærar þakkir","glæsilegt","frábært, takk","ekkert mál","hentar bara fínt","hentar vel","works perfectly","works well for us","móttekið"]}',
 '["Lesa hvort staðfestingin kallar á verk (bókun í Dagskrá, pöntun, nýr reikningur)","Sé svo: verkið fer af stað, ekkert svar þarf","Annars: merkja „Þarf ekkert svar“"]',
 null, null),
('annad', 'Annað erindi frá viðskiptavini', 'Erindi sem fellur ekki í hina flokkana.', 900, 'venjulegt', true, '{"ord":[]}',
 '["Lesa erindið og þráðinn","Velja réttan flokk (þá lærir Anastasia) eða kenna nýja reglu","Drög í tón Agnars: stutt, kurteist, „Góðan daginn,“"]',
 null, 'postur')
on conflict (lykill) do nothing;

insert into public.anastasia_kennsla (flokkur, regla, kennt_af) values
(null, 'Svör byrja á „Góðan daginn,“ og eru stutt. Aldrei „Sæl/l“ og aldrei nafn viðtakanda fremst.', 'Agnar (eldri regla, postur-reply)'),
(null, 'Aldrei segja kúnna að reikningur finnist ekki, að hann geti verið frá öðrum, né biðja hann um greiðsluseðil eða afrit. Finnist reikningurinn ekki er Agnari sagt það, ekki kúnnanum.', 'Agnar 12.12.2026'),
('reikningur_spurt', 'Segðu hvað þetta er. Sé það yfirferð með akstri eða skýrslugerð heitir það „árleg þjónusta slökkvitækja“. Einn punktur á hvern lið reikningsins og reikningurinn fylgir sem PDF.', 'Agnar 12.12.2026'),
('reikningur_afrit', 'Reikningurinn fylgir sem PDF. Drög án viðhengis mega ekki segja „meðfylgjandi“.', 'Agnar 12.12.2026');
