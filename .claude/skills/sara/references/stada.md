# Staða keyrslunnar

_Mælt **01.01.2027**._

> **Staðan er í grunninum, ekki hér.** Listar yfir fyrirtæki sem „bíða“ stóðu í þessari skrá og voru rangir í bæði skiptin
> sem þeir voru mældir: 09.09.2026 voru öll 11 fyrirtækin búin, og 01.01.2027 voru aftur öll 11 með skýrslu og reikning
> 2026. Þess vegna eru þeir teknir út (leiðrétt 01.01.2027: hér stóðu töflurnar „Bíður“, „Klárað“ og „Eldri bið“ frá
> 09.09.2026, og kafli um 19 Cowork-mál á Þjónustuborðinu sem biðu; ekkert þeirra er opið lengur). Skrifaðu ekki nýjan
> lista hingað: keyrðu fyrirspurnina.

## SARA-BORÐIÐ er staðan

Biðröðin lifir í Supabase-töflunni **`sara_yfirferd`** (72 kláraðar línur og 2 sem bíða síðan í september, mælt 01.01.2027)
og birtist á Þjónustuborðinu í hamnum „Vinnublöð“ (`js/patches/368-thjonustubord5.js`; leiðrétt 01.01.2027: hér stóð patch
364, sem var eytt 11.09.2026).

```sql
select id, fyrirtaeki, stada, spurning
from sara_yfirferd where stada in ('bidur','samthykkt') order by rod;
```

### Hakið er grænt ljós — bíddu eftir því

Agnar 09.09.2026: *„check mark sem ég get sett sem þú mátt þá klára að gera skýrsluna
og invoicið.. ég síðan sendi hana af stað í kröfuyfirlit"*.

- `stada = 'bidur'` → **snertu ekkert.** Skrifaðu tillöguna í borðið og bíddu.
- `stada = 'samthykkt'` → Agnar hefur hakað við. Núna má klára skýrsluna og setja
  „í vinnslu". **Ekki „Klára heimsókn"** — hann sendir sjálfur í kröfuyfirlit.
- `stada = 'klarad'` → afgreitt, felst af borðinu.

Hann breytir **fjölda og verði beint í borðinu** áður en hann hakar. Lestu því
`linur`, `akstur`, `skyrslugerd` og `texti` úr töflunni *þegar hakið kemur* — ekki það
sem þú lagðir til í upphafi. Athugasemdareiturinn (`athugasemd`) er skilaboð til þín.

## Gildra sem fannst 09.09.2026 — reikningur á RÖNGU customer_id

`R-000532` (Steinhella 14, 37.768 kr, kt 440912-0360) ber `customer_id = 1103`, sem er
**„Bláa sjoppan"** — allt annað fyrirtæki. Hann finnst aðeins gegnum `customer_base_id`
(1051). Nafn og kt á reikningnum eru rétt svo hann rukkast rétt, en **hver uppfletting sem
joinar á `customer_id` eignar hann röngum kúnna** — og fyrirtæki lítur út fyrir að vera
órukkað þegar það er það ekki.

**Þess vegna: leitaðu ALLTAF að sölum á BÁÐUM lyklum.**

```sql
select * from solur where customer_id = <fid> or customer_base_id = <bid>;
```

## Tvö félög á sama stað

**Grasnytjar ehf Hjarðarbóli (697) og Hjarðarból ehf (578) eru sitt hvort félagið**, hvort með sína kennitölu. Agnar staðfesti
09.09.2026 að úttektin á Hjarðarbóli er hjá Grasnytjum (697). Ekki sameina þau og ekki skrá úttekt á 578.

## Fyrirspurnin sem segir sannleikann

Árið er 2026 á fimm stöðum hér að neðan. Settu árið sem spurt er um (`last_year_inspected`, `field_inspected_year`,
`steps_<ár>`, `report_year` og dagsetningu sölunnar).

```sql
with ars as (
  select key::bigint id, value v
  from app_settings, jsonb_each(settings->'arsskodun_customers') where id = 1
)
select f.id, f.nafn,
  case when (a.v->>'last_year_inspected')  = '2026' then 'BUID'
       when (a.v->>'field_inspected_year') = '2026' then 'I VINNSLU'
       else 'OSNERT' end as stada,
  coalesce((select string_agg(k,'+' order by k)
            from jsonb_each(coalesce(a.v->'steps_2026','{}'::jsonb)) x(k,val)
            where val = 'true'::jsonb), '-') as threp,
  (select count(*) from uttaeki u where u.fyrirtaeki_id = f.id) as taeki,
  (select count(*) from arsskodun_report_facts r
     where r.fyrirtaeki_id = f.id and r.report_year = 2026) as skyrsla,
  (select count(*) from solur s
     where (s.customer_id = f.id or s.customer_base_id = f.customer_base_id)
       and s.created_at >= '2026-01-01' and s.created_at < '2027-01-01') as solur
from fyrirtaeki f left join ars a on a.id = f.id
where f.id in (…) and f.deleted_at is null;
```

**Merkið um falskt grænt:** `stada = BUID` en `skyrsla = 0` eða `solur = 0`. Undantekning: skoðun í desember er oft rukkuð í
janúar, svo gáðu að sölu fyrstu vikur næsta árs áður en `solur = 0` er sagt vanta.

## Í kerfinu

- `294-uttektartexti.js` í framleiðslu; „✨ Búa til texta"-hnappurinn kom í `15be32b`.
- Orðalagið er komið inn (29.10.2026): textinn segir hve mörg tæki voru yfirfarin, hve mörg endurhlaðin og hve mörg ný
  (leiðrétt 01.01.2027: hér stóð að hnappurinn skrifaði enn „fengu hleðslu og fulla áfyllingu“). Sjá `husmal.md`.
- Staða per tæki lendir í **`uttaeki.service_choice`** (`yfirferd` · `hledsla` · `nyitt`).
  Mælt 09.09.2026: 2.259 `yfirferd`, 163 `hledsla`, 2 `nyitt`, 3.668 tóm.
