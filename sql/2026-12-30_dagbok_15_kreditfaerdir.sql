-- 30.12.2026: „Reikningur án kröfu eða greiðslu" taldi kreditfærða reikninga með (19 í stað 3).
-- Ástæða: kreditreikningurinn ber credit_of/kredit_a, ekki salan sem hann núllar, svo „credit_of is null"
-- á sölunni útilokaði aðeins kreditreikningana sjálfa. Fallinu er breytt á staðnum; endurkeyrsla gerir ekkert.
do $do$
declare d text; a text := 'and s.credit_of is null and s.kredit_a is null'; n text;
begin
  d := pg_get_functiondef('public.dagbok_oklarad()'::regprocedure);
  if position('kreditfaerd med annarri rod' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'akkeri fannst ekki nakvaemlega einu sinni'; end if;
  n := a || E'\n    /* kreditfaerd med annarri rod: kreditreikningurinn ber credit_of/kredit_a, ekki salan sjalf */'
         || E'\n    and not exists (select 1 from public.solur kr where coalesce(kr.is_credit, false) and coalesce(kr.status, '''') <> ''void'' and (kr.credit_of = s.id or kr.kredit_a = s.num))';
  execute replace(d, a, n);
end $do$;
