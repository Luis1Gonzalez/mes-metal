-- =====================================================================
-- Consumibles
--   - Acceso: programadores y jefe de sección (admin siempre). Quien entra,
--     gestiona todo: pide, tramita, recibe, toca el stock y el catálogo.
--   - Recepción parcial: se indica cuánto llegó; suma al stock. El pedido se
--     cierra cuando llega todo o al marcar "dar por servido".
--   - Duplicados: pedir algo que ya está en "A pedir" suma la cantidad, y
--     pasar a "Pedidos" algo que ya está pedido (sin recibir nada) también.
--   - La unidad de un artículo ya no se cambia desde el stock.
-- =====================================================================

create function public.accede_consumibles()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.tiene_rol(array['programador', 'jefe_seccion'])
$$;

alter table public.peticiones_consumible
  add column cantidad_recibida integer not null default 0 check (cantidad_recibida >= 0);

-- Los ya recibidos antes de esta migración llegaron completos
update public.peticiones_consumible set cantidad_recibida = cantidad where estado = 'recibido';

-- ---------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------
drop policy "consumibles: ver" on public.consumibles;
drop policy "consumibles: gestionar" on public.consumibles;
drop policy "consumibles: borrar" on public.consumibles;
drop policy "peticiones: ver" on public.peticiones_consumible;
drop policy "peticiones: cancelar" on public.peticiones_consumible;

create policy "consumibles: ver" on public.consumibles
  for select to authenticated using (public.accede_consumibles());

create policy "consumibles: gestionar" on public.consumibles
  for update to authenticated
  using (public.accede_consumibles()) with check (public.accede_consumibles());

create policy "consumibles: borrar" on public.consumibles
  for delete to authenticated using (public.accede_consumibles());

create policy "peticiones: ver" on public.peticiones_consumible
  for select to authenticated using (public.accede_consumibles());

create policy "peticiones: cancelar" on public.peticiones_consumible
  for delete to authenticated using (estado = 'a_pedir' and public.accede_consumibles());

-- Nombre, favorito y mínimo se editan; la unidad y el stock no (el stock
-- solo cambia con las funciones de abajo)
create or replace function public.proteger_stock_consumible()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stock is distinct from old.stock and current_setting('app.cambio_stock', true) is distinct from 'si' then
    new.stock := old.stock;
  end if;
  new.unidad := old.unidad;
  if not new.favorito then
    new.stock_minimo := null;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------------
create or replace function public.solicitar_consumible(p_nombre text, p_cantidad integer, p_unidad text default 'unidades', p_nota text default null)
returns public.peticiones_consumible
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := btrim(p_nombre);
  v_consumible public.consumibles;
  v_peticion public.peticiones_consumible;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'pedir consumibles');

  if v_nombre is null or v_nombre = '' then
    raise exception 'Indica qué hay que pedir.' using errcode = 'P0001';
  end if;
  if coalesce(p_cantidad, 0) < 1 then
    raise exception 'La cantidad debe ser al menos 1.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('consumible|' || lower(v_nombre)));

  select * into v_consumible from public.consumibles where lower(btrim(nombre)) = lower(v_nombre);
  if not found then
    insert into public.consumibles (nombre, unidad) values (v_nombre, coalesce(p_unidad, 'unidades'))
    returning * into v_consumible;
  end if;

  -- Si ya está en "A pedir", se suma la cantidad en vez de repetirlo
  update public.peticiones_consumible set cantidad = cantidad + p_cantidad
  where id = (select id from public.peticiones_consumible
              where consumible_id = v_consumible.id and estado = 'a_pedir'
              order by created_at limit 1)
  returning * into v_peticion;
  if found then
    return v_peticion;
  end if;

  insert into public.peticiones_consumible (consumible_id, cantidad, nota, solicitado_por)
  values (v_consumible.id, p_cantidad, nullif(btrim(p_nota), ''), auth.uid())
  returning * into v_peticion;
  return v_peticion;
end;
$$;

create or replace function public.marcar_consumible_pedido(p_peticion_id uuid)
returns public.peticiones_consumible
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_peticion public.peticiones_consumible;
  v_existente public.peticiones_consumible;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'tramitar pedidos de consumibles');

  select * into v_peticion from public.peticiones_consumible
  where id = p_peticion_id and estado = 'a_pedir' for update;
  if not found then
    raise exception 'La petición no existe o ya estaba pedida.' using errcode = 'P0001';
  end if;

  -- Si ya hay un pedido en camino del mismo artículo (sin nada recibido), se suma a él
  select * into v_existente from public.peticiones_consumible
  where consumible_id = v_peticion.consumible_id and estado = 'pedido' and cantidad_recibida = 0
  order by pedido_at limit 1 for update;
  if found then
    update public.peticiones_consumible set cantidad = cantidad + v_peticion.cantidad
    where id = v_existente.id returning * into v_existente;
    delete from public.peticiones_consumible where id = v_peticion.id;
    return v_existente;
  end if;

  update public.peticiones_consumible
  set estado = 'pedido', pedido_por = auth.uid(), pedido_at = now()
  where id = p_peticion_id
  returning * into v_peticion;
  return v_peticion;
end;
$$;

-- Recibir (todo o parte). Lo recibido suma al stock en la misma transacción.
create function public.recibir_consumible(p_peticion_id uuid, p_cantidad integer, p_dar_por_servido boolean default false)
returns public.peticiones_consumible
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_peticion public.peticiones_consumible;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'recibir pedidos de consumibles');

  if p_cantidad is null or p_cantidad < 0 then
    raise exception 'Indica cuánto ha llegado.' using errcode = 'P0001';
  end if;
  if p_cantidad = 0 and not coalesce(p_dar_por_servido, false) then
    raise exception 'Indica cuánto ha llegado o márcalo como servido.' using errcode = 'P0001';
  end if;

  update public.peticiones_consumible
  set cantidad_recibida = cantidad_recibida + p_cantidad,
      estado = case when cantidad_recibida + p_cantidad >= cantidad or p_dar_por_servido then 'recibido' else estado end,
      recibido_por = case when cantidad_recibida + p_cantidad >= cantidad or p_dar_por_servido then auth.uid() else recibido_por end,
      recibido_at = case when cantidad_recibida + p_cantidad >= cantidad or p_dar_por_servido then now() else recibido_at end
  where id = p_peticion_id and estado = 'pedido'
  returning * into v_peticion;

  if not found then
    raise exception 'La petición no existe o no está pedida.' using errcode = 'P0001';
  end if;

  if p_cantidad > 0 then
    perform set_config('app.cambio_stock', 'si', true);
    update public.consumibles set stock = stock + p_cantidad where id = v_peticion.consumible_id;
  end if;
  return v_peticion;
end;
$$;

-- Compatibilidad: "recibido" = llega lo que faltaba y se cierra
create or replace function public.marcar_consumible_recibido(p_peticion_id uuid)
returns public.peticiones_consumible
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pendiente integer;
begin
  select greatest(cantidad - cantidad_recibida, 0) into v_pendiente
  from public.peticiones_consumible where id = p_peticion_id;
  return public.recibir_consumible(p_peticion_id, coalesce(v_pendiente, 0), true);
end;
$$;

create or replace function public.ajustar_stock_consumible(p_consumible_id uuid, p_delta integer)
returns public.consumibles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consumible public.consumibles;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'cambiar el stock de consumibles');

  if p_delta is null or p_delta = 0 then
    raise exception 'Indica cuántas unidades sumar o restar.' using errcode = 'P0001';
  end if;

  perform set_config('app.cambio_stock', 'si', true);
  update public.consumibles set stock = stock + p_delta
  where id = p_consumible_id and stock + p_delta >= 0
  returning * into v_consumible;

  if not found then
    if not exists (select 1 from public.consumibles where id = p_consumible_id) then
      raise exception 'El consumible no existe.' using errcode = 'P0002';
    end if;
    raise exception 'No hay tanto stock.' using errcode = 'P0001';
  end if;
  return v_consumible;
end;
$$;

revoke execute on function public.accede_consumibles() from public, anon;
grant execute on function public.accede_consumibles() to authenticated;
revoke execute on function public.recibir_consumible(uuid, integer, boolean) from public, anon;
grant execute on function public.recibir_consumible(uuid, integer, boolean) to authenticated;
