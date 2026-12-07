-- =====================================================================
-- Consumibles de oficina: catálogo, peticiones (a pedir → pedido →
-- recibido) y avisos en la app por Supabase Realtime.
-- Permisos (= permisos.js):
--   pedir y gastar stock ........ oficina (consumible:solicitar / usar)
--   tramitar y editar catálogo ... jefe de sección (consumible:gestionar)
-- =====================================================================

create table public.consumibles (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  unidad text not null default 'unidades' check (unidad in ('unidades', 'cajas', 'rollos')),
  stock integer not null default 0 check (stock >= 0),
  favorito boolean not null default false,
  -- el stock mínimo solo tiene sentido (y solo se permite) en los favoritos
  stock_minimo integer check (stock_minimo >= 0),
  created_at timestamptz not null default now(),
  constraint consumibles_minimo_solo_favoritos check (favorito or stock_minimo is null)
);

create unique index consumibles_nombre_key on public.consumibles (lower(btrim(nombre)));

create table public.peticiones_consumible (
  id uuid primary key default gen_random_uuid(),
  consumible_id uuid not null references public.consumibles (id) on delete cascade,
  cantidad integer not null check (cantidad > 0),
  estado text not null default 'a_pedir' check (estado in ('a_pedir', 'pedido', 'recibido')),
  nota text,
  solicitado_por uuid references public.profiles (id) on delete set null,
  pedido_por uuid references public.profiles (id) on delete set null,
  recibido_por uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  pedido_at timestamptz,
  recibido_at timestamptz
);

create index peticiones_consumible_estado_idx on public.peticiones_consumible (estado, created_at desc);

alter table public.consumibles enable row level security;
alter table public.peticiones_consumible enable row level security;

create policy "consumibles: ver" on public.consumibles
  for select to authenticated using (public.es_oficina());

-- Editar el catálogo (nombre, unidad, favorito, mínimo): gestores.
-- El stock no se edita a mano: solo con ajustar_stock_consumible y al recibir.
create policy "consumibles: gestionar" on public.consumibles
  for update to authenticated
  using (public.tiene_rol(array['jefe_seccion'])) with check (public.tiene_rol(array['jefe_seccion']));

create policy "consumibles: borrar" on public.consumibles
  for delete to authenticated using (public.tiene_rol(array['jefe_seccion']));

create policy "peticiones: ver" on public.peticiones_consumible
  for select to authenticated using (public.es_oficina());

-- Cancelar una petición que aún no se ha pedido: quien la hizo o un gestor
create policy "peticiones: cancelar" on public.peticiones_consumible
  for delete to authenticated
  using (estado = 'a_pedir' and (solicitado_por = auth.uid() or public.tiene_rol(array['jefe_seccion'])));

-- El stock solo cambia por las funciones de abajo
create function public.proteger_stock_consumible()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stock is distinct from old.stock and current_setting('app.cambio_stock', true) is distinct from 'si' then
    new.stock := old.stock;
  end if;
  if not new.favorito then
    new.stock_minimo := null;
  end if;
  return new;
end;
$$;

create trigger proteger_stock
  before update on public.consumibles
  for each row execute function public.proteger_stock_consumible();

-- ---------------------------------------------------------------------
-- Avisos en la app (los crean triggers; la app los recibe por Realtime)
-- Destinatario: un usuario concreto o todos los de un rol
-- ---------------------------------------------------------------------
create table public.avisos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('peticion_nueva', 'peticion_pedida', 'peticion_recibida', 'stock_minimo')),
  mensaje text not null,
  destinatario_id uuid references public.profiles (id) on delete cascade,
  destinatario_rol text,
  -- quien lo provoca no recibe su propio aviso
  origen_id uuid references public.profiles (id) on delete set null,
  referencia_id uuid,
  created_at timestamptz not null default now(),
  constraint avisos_con_destinatario check (destinatario_id is not null or destinatario_rol is not null)
);

create index avisos_created_at_idx on public.avisos (created_at desc);

alter table public.avisos enable row level security;

create policy "avisos: ver los míos" on public.avisos
  for select to authenticated
  using (
    origen_id is distinct from auth.uid()
    and (destinatario_id = auth.uid() or (destinatario_rol is not null and public.tiene_rol(array[destinatario_rol])))
  );

alter publication supabase_realtime add table public.avisos;

create function public.avisar_peticion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text;
  v_unidad text;
begin
  select nombre, unidad into v_nombre, v_unidad from public.consumibles where id = new.consumible_id;

  if tg_op = 'INSERT' then
    insert into public.avisos (tipo, mensaje, destinatario_rol, origen_id, referencia_id)
    values ('peticion_nueva', format('Nueva petición: %s %s de %s', new.cantidad, v_unidad, v_nombre),
            'jefe_seccion', new.solicitado_por, new.id);
  elsif new.estado = 'pedido' and old.estado = 'a_pedir' and new.solicitado_por is not null then
    insert into public.avisos (tipo, mensaje, destinatario_id, origen_id, referencia_id)
    values ('peticion_pedida', format('Ya está pedido: %s %s de %s', new.cantidad, v_unidad, v_nombre),
            new.solicitado_por, new.pedido_por, new.id);
  elsif new.estado = 'recibido' and old.estado = 'pedido' and new.solicitado_por is not null then
    insert into public.avisos (tipo, mensaje, destinatario_id, origen_id, referencia_id)
    values ('peticion_recibida', format('Ha llegado: %s %s de %s', new.cantidad, v_unidad, v_nombre),
            new.solicitado_por, new.recibido_por, new.id);
  end if;
  return new;
end;
$$;

create trigger avisar_peticion
  after insert or update of estado on public.peticiones_consumible
  for each row execute function public.avisar_peticion();

-- Un favorito que baja hasta su mínimo (o por debajo) avisa a los gestores
create function public.avisar_stock_minimo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.favorito and new.stock_minimo is not null
     and new.stock <= new.stock_minimo and old.stock > new.stock_minimo then
    insert into public.avisos (tipo, mensaje, destinatario_rol, origen_id, referencia_id)
    values ('stock_minimo', format('%s ha llegado al mínimo: quedan %s %s', new.nombre, new.stock, new.unidad),
            'jefe_seccion', auth.uid(), new.id);
  end if;
  return new;
end;
$$;

create trigger avisar_stock_minimo
  after update of stock on public.consumibles
  for each row execute function public.avisar_stock_minimo();

-- ---------------------------------------------------------------------
-- Funciones (RPC)
-- ---------------------------------------------------------------------

-- Pedir un consumible. Si no existe en el catálogo (por nombre, sin
-- distinguir mayúsculas), se da de alta con la unidad indicada.
create function public.solicitar_consumible(p_nombre text, p_cantidad integer, p_unidad text default 'unidades', p_nota text default null)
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
  perform public.exigir_rol(array['programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos'], 'pedir consumibles');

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

  insert into public.peticiones_consumible (consumible_id, cantidad, nota, solicitado_por)
  values (v_consumible.id, p_cantidad, nullif(btrim(p_nota), ''), auth.uid())
  returning * into v_peticion;
  return v_peticion;
end;
$$;

create function public.marcar_consumible_pedido(p_peticion_id uuid)
returns public.peticiones_consumible
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_peticion public.peticiones_consumible;
begin
  perform public.exigir_rol(array['jefe_seccion'], 'tramitar pedidos de consumibles');

  update public.peticiones_consumible
  set estado = 'pedido', pedido_por = auth.uid(), pedido_at = now()
  where id = p_peticion_id and estado = 'a_pedir'
  returning * into v_peticion;

  if not found then
    raise exception 'La petición no existe o ya estaba pedida.' using errcode = 'P0001';
  end if;
  return v_peticion;
end;
$$;

-- Al recibir, la cantidad se suma al stock en la misma transacción
create function public.marcar_consumible_recibido(p_peticion_id uuid)
returns public.peticiones_consumible
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_peticion public.peticiones_consumible;
begin
  perform public.exigir_rol(array['jefe_seccion'], 'tramitar pedidos de consumibles');

  update public.peticiones_consumible
  set estado = 'recibido', recibido_por = auth.uid(), recibido_at = now()
  where id = p_peticion_id and estado = 'pedido'
  returning * into v_peticion;

  if not found then
    raise exception 'La petición no existe o no está pedida.' using errcode = 'P0001';
  end if;

  perform set_config('app.cambio_stock', 'si', true);
  update public.consumibles set stock = stock + v_peticion.cantidad where id = v_peticion.consumible_id;
  return v_peticion;
end;
$$;

-- Gastar (delta < 0) o corregir (delta > 0) el stock; nunca por debajo de 0
create function public.ajustar_stock_consumible(p_consumible_id uuid, p_delta integer)
returns public.consumibles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consumible public.consumibles;
begin
  perform public.exigir_rol(array['programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos'], 'cambiar el stock de consumibles');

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

revoke execute on function
  public.solicitar_consumible(text, integer, text, text),
  public.marcar_consumible_pedido(uuid),
  public.marcar_consumible_recibido(uuid),
  public.ajustar_stock_consumible(uuid, integer)
from public, anon;

grant execute on function
  public.solicitar_consumible(text, integer, text, text),
  public.marcar_consumible_pedido(uuid),
  public.marcar_consumible_recibido(uuid),
  public.ajustar_stock_consumible(uuid, integer)
to authenticated;
