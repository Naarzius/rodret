-- Production parser regression cases; all results must be true.
-- Does not transfer workshops or change application rows.
SELECT public.malverkstad_decimaltal('1,0') = 1.0 AS comma_decimal;
SELECT public.malverkstad_decimaltal('1.0') = 1.0 AS point_decimal;
SELECT public.malverkstad_decimaltal(' 1,0 ') = 1.0 AS surrounding_spaces;
SELECT public.malverkstad_decimaltal('') IS NULL AS empty_value;
SELECT public.malverkstad_decimaltal('   ') IS NULL AS whitespace_value;
SELECT public.malverkstad_decimaltal('-1,25') = -1.25 AS negative_decimal;
SELECT public.malverkstad_decimaltal('0') = 0 AS zero_preserved;
SELECT public.malverkstad_decimaltal('1,234.56') = 1234.56 AS american_grouped;
SELECT public.malverkstad_decimaltal('1.234,56') = 1234.56 AS european_grouped;
SELECT public.malverkstad_decimaltal('1 234,56') = 1234.56 AS swedish_grouped;
SELECT public.malverkstad_decimaltal('1,234') = 1.234 AS ambiguous_comma_european;
SELECT public.malverkstad_decimaltal('1.234') = 1234 AS ambiguous_point_european;
-- Invalid text must raise 22023 rather than become zero or disappear.
DO $$ BEGIN
 BEGIN
  PERFORM public.malverkstad_decimaltal('fel');
  RAISE EXCEPTION 'Invalid text was accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL;
 END;
END $$;
SELECT position('public.malverkstad_decimaltal(m->>''malvarde'')' IN pg_get_functiondef('public.overfor_planeringssession(uuid)'::regprocedure)) > 0 AS target_uses_parser;
SELECT position('public.malverkstad_decimaltal(m->>''utgangsvarde'')' IN pg_get_functiondef('public.overfor_planeringssession(uuid)'::regprocedure)) > 0 AS baseline_uses_parser;