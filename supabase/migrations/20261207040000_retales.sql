-- =====================================================================
-- Retales desde la punzonadora: alta rápida (fusiona iguales) y ajuste
-- atómico de cantidad. Altas y cambios solo por RPC; borrar sigue por RLS.
-- Roles: programador, jefe de sección y operario (chapa:gestionar_retales)
-- =====================================================================

drop policy "chapas_retales: gestionar" on public.chapas_retales;

create policy "chapas_retales: eliminar" on public.chapas_retales
  for delete to authenticated
  using (public.tiene_rol(array['programador', 'jefe_seccion', 'operario']));

-- Alta de retal. Si ya hay uno idéntico (material, espesor y medidas), se
-- suma la cantidad a ese en vez de crear otro. Devuelve el retal y si se sumó.
create function public.alta_retal(
  p_material text, p_espesor numeric, p_ancho numeric, p_largo numeric, p_cantidad integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_material text := btrim(p_material);
  v_retal public.chapas_retales;
  v_sumado boolean := false;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion', 'operario'], 'gestionar retales');

  if v_material is null or v_material = '' then
    raise exception 'Indica el material.' using errcode = 'P0001';
  end if;
  if coalesce(p_espesor, 0) <= 0 or coalesce(p_ancho, 0) <= 0 or coalesce(p_largo, 0) <= 0 then
    raise exception 'Espesor, ancho y largo deben ser mayores que 0.' using errcode = 'P0001';
  end if;
  if coalesce(p_cantidad, 0) < 1 then
    raise exception 'La cantidad debe ser al menos 1.' using errcode = 'P0001';
  end if;

  -- Serializa altas de la misma medida para que dos operarios no creen duplicados
  perform pg_advisory_xact_lock(hashtext(lower(v_material) || '|' || p_espesor || '|' || p_ancho || '|' || p_largo));

  update public.chapas_retales
  set cantidad = cantidad + p_cantidad
  where lower(material) = lower(v_material) and espesor = p_espesor and ancho = p_ancho and largo = p_largo
  returning * into v_retal;

  if found then
    v_sumado := true;
  else
    insert into public.chapas_retales (material, espesor, ancho, largo, cantidad)
    values (v_material, p_espesor, p_ancho, p_largo, p_cantidad)
    returning * into v_retal;
  end if;

  return jsonb_build_object('retal', to_jsonb(v_retal), 'sumado', v_sumado);
end;
$$;

-- Suma o resta unidades de forma atómica (nunca por debajo de 0)
create function public.ajustar_cantidad_retal(p_retal_id uuid, p_delta integer)
returns public.chapas_retales
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_retal public.chapas_retales;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion', 'operario'], 'gestionar retales');

  if p_delta is null or p_delta = 0 then
    raise exception 'Indica cuántas unidades sumar o restar.' using errcode = 'P0001';
  end if;

  update public.chapas_retales
  set cantidad = cantidad + p_delta
  where id = p_retal_id and cantidad + p_delta >= 0
  returning * into v_retal;

  if not found then
    if not exists (select 1 from public.chapas_retales where id = p_retal_id) then
      raise exception 'El retal no existe.' using errcode = 'P0002';
    end if;
    raise exception 'No quedan suficientes unidades de este retal.' using errcode = 'P0001';
  end if;

  return v_retal;
end;
$$;

revoke execute on function
  public.alta_retal(text, numeric, numeric, numeric, integer),
  public.ajustar_cantidad_retal(uuid, integer)
from public, anon;

grant execute on function
  public.alta_retal(text, numeric, numeric, numeric, integer),
  public.ajustar_cantidad_retal(uuid, integer)
to authenticated;
