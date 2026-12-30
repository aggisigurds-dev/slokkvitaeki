-- 30.12.2026 — keyrt á framleiðslu. Þrjár fyrirspurnir sem gengu í gegnum alla töfluna í hverju kalli:
--   nýjasta fetched_at / received_at í pósthólfi (postholf, vip-postur, afgreidsla, kerfisyfirlit): 40 ms → 0,05 ms (4.892 → 3 blokkir)
--   keyrslur síðasta sólarhrings í automation_runs: 9,8 ms → 0,16 ms
-- Stakar eru þær ódýrar; saman, í hundruðum kalla, áttu þær þátt í að metta örgjörva gagnagrunnsins (frysting 30.12 kl. 01:08).
create index if not exists email_digest_fetched_nl_idx on public.email_digest (fetched_at desc nulls last);
create index if not exists email_digest_received_nl_idx on public.email_digest (received_at desc nulls last);
create index if not exists automation_runs_started_idx on public.automation_runs (started_at desc);
-- Til baka: drop index public.email_digest_fetched_nl_idx, public.email_digest_received_nl_idx, public.automation_runs_started_idx;
