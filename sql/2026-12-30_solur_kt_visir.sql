-- 30.12.2026: v_verk_an_reiknings og v_kredit_an_endurgerdar bera kennitölu sölu saman með regexp_replace og lásu
-- alla söluskrána fyrir hverja röð. Mælt með og án vísis í sömu færslu, sama md5 á öllum röðum:
-- v_verk_an_reiknings 455 → 25 ms · v_kredit_an_endurgerdar 121 → 5 ms.
create index if not exists solur_kt_tolur_idx on public.solur ((regexp_replace(coalesce(customer_kt,''),'\D','','g')));
