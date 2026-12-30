-- =====================================================================
-- Lotes: permisos de lanzamiento y finalización, y fases del proceso
--   - Lanzar a producción: también programadores y jefe de sección.
--     (Deshacer el lanzamiento sigue siendo solo de jefes de turno y procesos.)
--   - Finalizar la programación: el dueño, un programador involucrado o un
--     rol con "finalizar lote ajeno" (jefe de sección; admin siempre).
--     El lote sigue figurando como programado por quien se lo pidió.
--   - La fase "Pendiente" (Lanzado a producción) deja de ser parte del
--     proceso: al lanzar, el lote entra directo en la primera fase real.
--     Se conserva la fila para los lotes y el historial antiguos.
--   - Colores de fase que no se confunden con los de los estados.
-- =====================================================================

alter table public.fases_produccion add column en_proceso boolean not null default true;
update public.fases_produccion set en_proceso = false where nombre = 'Pendiente';

-- Siguiente fase del proceso (desde una fase antigua fuera del proceso
-- también funciona: devuelve la primera del proceso con mayor orden)
create or replace function public.fase_siguiente(p_fase text)
returns text
language sql
stable
set search_path = ''
as $$
  select nombre from public.fases_produccion
  where en_proceso
    and orden > (select orden from public.fases_produccion where nombre = p_fase)
  order by orden
  limit 1
$$;

revoke execute on function public.fase_siguiente(text) from public, anon, authenticated;

create or replace function public.lanzar_lote(p_lote_id uuid)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_primera text := (select nombre from public.fases_produccion where en_proceso order by orden limit 1);
begin
  perform public.exigir_rol(array['programador', 'jefe_turno', 'jefe_seccion'], 'lanzar lotes a producción');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'programado' or v_lote.fase_actual is not null then
    raise exception 'Solo se puede lanzar un lote programado que espera en la estantería.' using errcode = 'P0001';
  end if;

  update public.lotes set fase_actual = v_primera, puesto = null where id = p_lote_id returning * into v_lote;
  insert into public.lote_fases_historial (lote_id, fase, cambiado_por) values (p_lote_id, v_primera, auth.uid());
  return v_lote;
end;
$$;

create or replace function public.finalizar_programacion(p_lote_id uuid, p_puesto integer, p_escaneo_url text)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'finalizar la programación');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'programando' then
    raise exception 'El lote no está en programación.' using errcode = 'P0001';
  end if;
  if v_lote.programador_id is distinct from auth.uid()
     and not exists (select 1 from public.lote_involucrados where lote_id = p_lote_id and usuario_id = auth.uid())
     and not public.tiene_rol(array['jefe_seccion']) then
    raise exception 'Solo quien programa el lote o un programador involucrado puede finalizarlo.' using errcode = '42501';
  end if;
  if p_puesto is null or p_puesto not between 1 and 27 then
    raise exception 'El puesto debe estar entre 1 y 27.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('estanteria'));
  if exists (select 1 from public.lotes where puesto = p_puesto and id <> p_lote_id) then
    raise exception 'El puesto % ya está ocupado.', p_puesto using errcode = '23505';
  end if;

  -- programador_id no cambia: sigue figurando quien se lo pidió
  update public.lotes
  set estado = 'programado', fecha_finalizacion = now(), puesto = p_puesto, escaneo_url = p_escaneo_url
  where id = p_lote_id
  returning * into v_lote;
  return v_lote;
end;
$$;

update public.fases_produccion f set color = c.color
from (values
  ('Pendiente',    '#64748b'), -- solo lotes antiguos: gris, para no confundirse con "En producción"
  ('Punzonado',    '#0284c7'),
  ('Plegado',      '#4338ca'),
  ('Soldadura',    '#65a30d'),
  ('Pintura',      '#c026d3'),
  ('Montaje',      '#92400e'),
  ('Verificación', '#db2777'),
  ('Almacén',      '#475569'),
  ('Despacho',     '#1d4ed8')
) as c (nombre, color)
where f.nombre = c.nombre;
