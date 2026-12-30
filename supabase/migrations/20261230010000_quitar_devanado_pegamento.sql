-- =====================================================================
-- Se quitan las fases Devanado y Pegamento del proceso.
-- Los lotes que estén en ellas pasan a la fase siguiente que queda
-- (Devanado -> Punzonado, Pegamento -> Soldadura), las notas escritas en
-- ellas se conservan en esa misma fase siguiente, y se borra su historial.
-- =====================================================================

update public.lotes set fase_actual = 'Punzonado' where fase_actual = 'Devanado';
update public.lotes set fase_actual = 'Soldadura' where fase_actual = 'Pegamento';

update public.lote_notas set fase = 'Punzonado' where fase = 'Devanado';
update public.lote_notas set fase = 'Soldadura' where fase = 'Pegamento';

delete from public.lote_fases_historial where fase in ('Devanado', 'Pegamento');

delete from public.fases_produccion where nombre in ('Devanado', 'Pegamento');

-- Orden seguido otra vez (1, 2, 3...). Se pasa por negativos para no chocar
-- con el unique de "orden" mientras se renumera.
update public.fases_produccion set orden = -orden;
update public.fases_produccion f
set orden = n.nuevo
from (select nombre, row_number() over (order by -orden) as nuevo from public.fases_produccion) n
where f.nombre = n.nombre;
