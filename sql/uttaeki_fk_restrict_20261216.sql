-- Verk f4cc5521 (16.12.2026). KEYRT í skýinu sem migration uttaeki_fyrirtaeki_fk_on_delete_restrict.
--
-- Eyðing fyrirtækis (hörð DELETE) sem á tæki stöðvast nú í stað þess að skilja tækin eftir ótengd.
-- Mjúk eyðing (deleted_at) og allar vistanir eru óbreyttar.
--
-- NOT NULL á uttaeki.fyrirtaeki_id er EKKI sett: þessar leiðir senda ekki fyrirtaeki_id og myndu falla —
--   index.html (Geymsla, nýtt tæki) · js/settigeymslu.js (verk flutt í geymslu)
--   public.cowork_fyll_taeki_ur_skyrslum
-- Verkbeiðni ber aðeins nafn viðskiptavinar, svo auðkennið verður ekki sótt án ágiskunar.
--
-- Afturköllun: fyrri skilgreining liggur í innri.afrit_k_skema_20261216 (verk = 'f4cc5521'):
--   alter table public.uttaeki drop constraint uttaeki_fyrirtaeki_id_fkey;
--   alter table public.uttaeki add constraint uttaeki_fyrirtaeki_id_fkey
--     foreign key (fyrirtaeki_id) references public.fyrirtaeki(id) on delete set null;
alter table public.uttaeki drop constraint uttaeki_fyrirtaeki_id_fkey;
alter table public.uttaeki add constraint uttaeki_fyrirtaeki_id_fkey
  foreign key (fyrirtaeki_id) references public.fyrirtaeki(id) on delete restrict;
