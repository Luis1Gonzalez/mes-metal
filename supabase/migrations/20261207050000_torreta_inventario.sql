-- =====================================================================
-- Torreta: cada posición apunta a un punzón del inventario (antes, texto
-- libre). Se guarda toda la torreta de una vez con guardar_torreta.
-- =====================================================================

alter table public.torreta_posiciones
  add column herramienta_id uuid references public.herramientas (id) on delete set null;

-- Los códigos que ya coinciden con un punzón del inventario se conservan
update public.torreta_posiciones t
set herramienta_id = (
  select h.id from public.herramientas h
  where h.tipo = 'punzon' and lower(h.codigo) = lower(btrim(t.codigo_herramienta))
  order by h.created_at
  limit 1
)
where t.codigo_herramienta is not null;

alter table public.torreta_posiciones drop column codigo_herramienta;

create index torreta_posiciones_herramienta_idx on public.torreta_posiciones (herramienta_id);

-- Los cambios solo con guardar_torreta (valida tipo y unidades libres)
drop policy "torreta: editar" on public.torreta_posiciones;

-- p_posiciones: [{ "id": uuid, "tipo": text, "es_index": bool, "herramienta_id": uuid|null }, ...]
-- Se aplica todo o nada. Un punzón no puede estar montado en más posiciones
-- que unidades tiene en stock.
create function public.guardar_torreta(p_posiciones jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exceso record;
begin
  perform public.exigir_rol(array['programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos'], 'editar la torreta');

  if jsonb_typeof(p_posiciones) <> 'array' then
    raise exception 'Formato de posiciones no válido.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('torreta'));

  if exists (
    select 1 from jsonb_array_elements(p_posiciones) e
    where not exists (select 1 from public.torreta_posiciones t where t.id = (e ->> 'id')::uuid)
  ) then
    raise exception 'Alguna posición de la torreta no existe.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_posiciones) e
    left join public.herramientas h on h.id = (e ->> 'herramienta_id')::uuid
    where e ->> 'herramienta_id' is not null and (h.id is null or h.tipo <> 'punzon')
  ) then
    raise exception 'Solo se pueden montar punzones del inventario.' using errcode = 'P0001';
  end if;

  update public.torreta_posiciones t
  set tipo = nullif(btrim(e ->> 'tipo'), ''),
      es_index = coalesce((e ->> 'es_index')::boolean, false),
      herramienta_id = (e ->> 'herramienta_id')::uuid
  from jsonb_array_elements(p_posiciones) e
  where t.id = (e ->> 'id')::uuid;

  -- Con todo aplicado: ningún punzón montado más veces que su stock
  select h.codigo, h.stock, count(*) as montados into v_exceso
  from public.torreta_posiciones t
  join public.herramientas h on h.id = t.herramienta_id
  group by h.id, h.codigo, h.stock
  having count(*) > h.stock
  order by h.codigo
  limit 1;

  if found then
    raise exception 'No hay unidades suficientes de %: % en stock y % posiciones.',
      v_exceso.codigo, v_exceso.stock, v_exceso.montados using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.guardar_torreta(jsonb) from public, anon;
grant execute on function public.guardar_torreta(jsonb) to authenticated;
