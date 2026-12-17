-- Verk a27d648d (16.12.2026). KEYRT í skýinu sem migration document_pairs_status_urelt_endurgerd.
--
-- Nýtt gildi 'urelt_endurgerd': skjalið er úrelt og bíður endurgerðar. Aðeins rýmkun — engin röð breytist.
-- Sýnirnar (v_stadur_stada, v_stadur_yfirlit) telja aðeins 'klarad', svo merkt par telst ekki klárað.
--
-- Afturköllun: fyrri skilgreining liggur í innri.afrit_k_skema_20261216 (verk = 'a27d648d').
alter table public.document_pairs drop constraint document_pairs_status_check;
alter table public.document_pairs add constraint document_pairs_status_check
  check (status = any (array['klarad','vantar_reikning','vantar_skyrslu','reikn_payday','urelt_endurgerd']));
