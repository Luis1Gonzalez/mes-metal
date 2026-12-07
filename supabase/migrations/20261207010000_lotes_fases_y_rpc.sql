-- =====================================================================
-- Lotes: fases en tabla, código único y cambios de estado solo por RPC
-- Reglas de rol = src/config/permisos.js
-- =====================================================================

-- ---------------------------------------------------------------------
-- Fases de producción (ordenadas)
-- ---------------------------------------------------------------------
create table public.fases_produccion (
  nombre text primary key,
  orden integer not null unique,
  -- nombre a mostrar cuando el interno no es claro (null = usar nombre)
  nombre_visible text
);

insert into public.fases_produccion (nombre, orden, nombre_visible) values
  ('Pendiente',    1, 'Lanzado a producción'),
  ('Devanado',     2, null),
  ('Punzonado',    3, null),
  ('Plegado',      4, null),
  ('Pegamento',    5, null),
  ('Soldadura',    6, null),
  ('Pintura',      7, null),
  ('Montaje',      8, null),
  ('Verificación', 9, null),
  ('Almacén',     10, null),
  ('Despacho',    11, null);

alter table public.fases_produccion enable row level security;

create policy "fases: ver" on public.fases_produccion
  for select to authenticated using (public.es_oficina());

alter table public.lotes
  add constraint lotes_fase_actual_fkey
  foreign key (fase_actual) references public.fases_produccion (nombre) on update cascade;

alter table public.lote_fases_historial
  add constraint lote_fases_historial_fase_fkey
  foreign key (fase) references public.fases_produccion (nombre) on update cascade;

-- ---------------------------------------------------------------------
-- Código de lote único
-- ---------------------------------------------------------------------
alter table public.lotes add constraint lotes_codigo_key unique (codigo);

-- ---------------------------------------------------------------------
-- Escrituras en lotes e historial: solo a través de las funciones de abajo
-- (se mantiene el borrado de pendientes por RLS)
-- ---------------------------------------------------------------------
drop policy "lotes: crear" on public.lotes;
drop policy "lotes: editar" on public.lotes;
drop policy "historial: registrar" on public.lote_fases_historial;

-- ---------------------------------------------------------------------
-- Utilidades internas
-- ---------------------------------------------------------------------
create function public.exigir_rol(roles text[], accion text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Necesitas iniciar sesión.' using errcode = '42501';
  end if;
  if not public.tiene_rol(roles) then
    raise exception 'Tu rol no permite %.', accion using errcode = '42501';
  end if;
end;
$$;

-- Bloquea el lote para la transacción y lo devuelve (o falla si no existe)
create function public.lote_para_cambio(p_lote_id uuid)
returns public.lotes
language plpgsql
set search_path = ''
as $$
declare
  v_lote public.lotes;
begin
  select * into v_lote from public.lotes where id = p_lote_id for update;
  if not found then
    raise exception 'El lote no existe.' using errcode = 'P0002';
  end if;
  return v_lote;
end;
$$;

-- Primer puesto libre de la estantería (1..27), o null si está llena
create function public.primer_puesto_libre()
returns integer
language sql
stable
set search_path = ''
as $$
  select p from generate_series(1, 27) p
  where p not in (select puesto from public.lotes where puesto is not null)
  order by p
  limit 1
$$;

create function public.fase_siguiente(p_fase text)
returns text
language sql
stable
set search_path = ''
as $$
  select nombre from public.fases_produccion
  where orden > (select orden from public.fases_produccion where nombre = p_fase)
  order by orden
  limit 1
$$;

-- No ejecutables desde la API: solo las usan las funciones públicas de abajo
revoke execute on function public.exigir_rol(text[], text) from public, anon, authenticated;
revoke execute on function public.lote_para_cambio(uuid) from public, anon, authenticated;
revoke execute on function public.primer_puesto_libre() from public, anon, authenticated;
revoke execute on function public.fase_siguiente(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Crear lote: el código lo genera el servidor (LOTE DDMMAA-N, N = nº del día)
-- ---------------------------------------------------------------------
create function public.crear_lote()
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefijo text := 'LOTE ' || to_char(now() at time zone 'Europe/Madrid', 'DDMMYY') || '-';
  v_numero integer;
  v_lote public.lotes;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'crear lotes');

  -- Serializa las creaciones del mismo día para que no se repita el número
  perform pg_advisory_xact_lock(hashtext(v_prefijo));

  select coalesce(max(substring(codigo from length(v_prefijo) + 1)::integer), 0) + 1
    into v_numero
    from public.lotes
    where codigo like v_prefijo || '%'
      and substring(codigo from length(v_prefijo) + 1) ~ '^\d+$';

  insert into public.lotes (codigo, estado, creado_por)
  values (v_prefijo || v_numero, 'pendiente', auth.uid())
  returning * into v_lote;

  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------
-- Editar código: solo pendientes, quien lo creó o jefe de sección
-- ---------------------------------------------------------------------
create function public.editar_codigo_lote(p_lote_id uuid, p_codigo text)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_codigo text := btrim(p_codigo);
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'editar códigos de lote');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'pendiente' then
    raise exception 'Solo se puede cambiar el código de un lote pendiente.' using errcode = 'P0001';
  end if;
  if v_lote.creado_por is distinct from auth.uid() and not public.tiene_rol(array['jefe_seccion']) then
    raise exception 'Solo quien creó el lote o un jefe de sección puede cambiar su código.' using errcode = '42501';
  end if;
  if v_codigo is null or v_codigo = '' then
    raise exception 'El código no puede estar vacío.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.lotes where codigo = v_codigo and id <> p_lote_id) then
    raise exception 'Ya existe un lote con el código %.', v_codigo using errcode = '23505';
  end if;

  update public.lotes set codigo = v_codigo where id = p_lote_id returning * into v_lote;
  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------
-- Tomar lote ("Me la pido"): programador o jefe de sección
-- ---------------------------------------------------------------------
create function public.tomar_lote(p_lote_id uuid)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'tomar lotes');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'pendiente' then
    raise exception 'Este lote ya no está pendiente: alguien lo tomó antes.' using errcode = 'P0001';
  end if;

  update public.lotes
  set estado = 'programando', programador_id = auth.uid(), fecha_inicio_programacion = now()
  where id = p_lote_id
  returning * into v_lote;
  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------
-- Finalizar programación: solo quien lo programa; deja el lote en un puesto
-- ---------------------------------------------------------------------
create function public.finalizar_programacion(p_lote_id uuid, p_puesto integer, p_escaneo_url text)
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
  if v_lote.programador_id is distinct from auth.uid() and public.rol_actual() <> 'admin' then
    raise exception 'Solo quien programa el lote puede finalizarlo.' using errcode = '42501';
  end if;
  if p_puesto is null or p_puesto not between 1 and 27 then
    raise exception 'El puesto debe estar entre 1 y 27.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('estanteria'));
  if exists (select 1 from public.lotes where puesto = p_puesto and id <> p_lote_id) then
    raise exception 'El puesto % ya está ocupado.', p_puesto using errcode = '23505';
  end if;

  update public.lotes
  set estado = 'programado', fecha_finalizacion = now(), puesto = p_puesto, escaneo_url = p_escaneo_url
  where id = p_lote_id
  returning * into v_lote;
  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------
-- Lanzar a producción: jefe de turno; sale de la estantería a la 1ª fase
-- ---------------------------------------------------------------------
create function public.lanzar_lote(p_lote_id uuid)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_primera text := (select nombre from public.fases_produccion order by orden limit 1);
begin
  perform public.exigir_rol(array['jefe_turno'], 'lanzar lotes a producción');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'programado' or v_lote.fase_actual is not null then
    raise exception 'Solo se puede lanzar un lote programado que espera en la estantería.' using errcode = 'P0001';
  end if;

  update public.lotes set fase_actual = v_primera, puesto = null where id = p_lote_id returning * into v_lote;
  insert into public.lote_fases_historial (lote_id, fase, cambiado_por) values (p_lote_id, v_primera, auth.uid());
  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------
-- Avanzar fase: jefe de turno o de procesos. En la última fase, finaliza.
-- ---------------------------------------------------------------------
create function public.avanzar_fase(p_lote_id uuid)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_siguiente text;
begin
  perform public.exigir_rol(array['jefe_turno', 'jefe_procesos'], 'avanzar fases');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.fase_actual is null or v_lote.estado = 'finalizada' then
    raise exception 'El lote no está en producción.' using errcode = 'P0001';
  end if;

  v_siguiente := public.fase_siguiente(v_lote.fase_actual);

  if v_siguiente is null then
    update public.lotes set estado = 'finalizada', fecha_completado = now()
    where id = p_lote_id returning * into v_lote;
  else
    update public.lotes set fase_actual = v_siguiente where id = p_lote_id returning * into v_lote;
    insert into public.lote_fases_historial (lote_id, fase, cambiado_por) values (p_lote_id, v_siguiente, auth.uid());
  end if;

  return v_lote;
end;
$$;

-- ---------------------------------------------------------------------
-- Deshacer fase. El servidor decide con el historial real del lote:
--   reabrir             lote finalizado -> vuelve a su última fase
--   fase_anterior       vuelve a la fase anterior del historial
--   sacar_de_produccion estaba en la primera fase -> vuelve a la estantería
-- previsualizar_deshacer_fase dice qué pasará sin cambiar nada.
-- ---------------------------------------------------------------------
create function public.previsualizar_deshacer_fase(p_lote_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_anterior text;
  v_puesto integer;
begin
  perform public.exigir_rol(array['jefe_turno', 'jefe_procesos'], 'deshacer fases');

  select * into v_lote from public.lotes where id = p_lote_id;
  if not found then
    raise exception 'El lote no existe.' using errcode = 'P0002';
  end if;
  if v_lote.fase_actual is null then
    raise exception 'El lote no está en producción.' using errcode = 'P0001';
  end if;
  if v_lote.archivado then
    raise exception 'El lote está archivado.' using errcode = 'P0001';
  end if;

  if v_lote.estado = 'finalizada' then
    return jsonb_build_object('accion', 'reabrir', 'fase_actual', null, 'fase_destino', v_lote.fase_actual, 'puesto', null);
  end if;

  -- Fase anterior según el historial: la entrada previa a la de la fase actual
  select fase into v_anterior
  from public.lote_fases_historial
  where lote_id = p_lote_id
  order by fecha_cambio desc, id desc
  offset 1 limit 1;

  if v_anterior is not null then
    return jsonb_build_object('accion', 'fase_anterior', 'fase_actual', v_lote.fase_actual, 'fase_destino', v_anterior, 'puesto', null);
  end if;

  v_puesto := public.primer_puesto_libre();
  if v_puesto is null then
    raise exception 'No hay puestos libres en la estantería para devolver el lote.' using errcode = 'P0001';
  end if;
  return jsonb_build_object('accion', 'sacar_de_produccion', 'fase_actual', v_lote.fase_actual, 'fase_destino', null, 'puesto', v_puesto);
end;
$$;

create function public.deshacer_fase(p_lote_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_plan jsonb;
begin
  perform public.exigir_rol(array['jefe_turno', 'jefe_procesos'], 'deshacer fases');
  v_lote := public.lote_para_cambio(p_lote_id);
  perform pg_advisory_xact_lock(hashtext('estanteria'));
  v_plan := public.previsualizar_deshacer_fase(p_lote_id);

  case v_plan ->> 'accion'
    when 'reabrir' then
      update public.lotes set estado = 'programado', fecha_completado = null where id = p_lote_id;
    when 'fase_anterior' then
      delete from public.lote_fases_historial
      where id = (select id from public.lote_fases_historial where lote_id = p_lote_id
                  order by fecha_cambio desc, id desc limit 1);
      update public.lotes set fase_actual = v_plan ->> 'fase_destino' where id = p_lote_id;
    when 'sacar_de_produccion' then
      delete from public.lote_fases_historial where lote_id = p_lote_id;
      update public.lotes set fase_actual = null, puesto = (v_plan ->> 'puesto')::integer where id = p_lote_id;
  end case;

  return v_plan;
end;
$$;

-- ---------------------------------------------------------------------
-- Archivar: lotes finalizados; jefe de sección o de procesos
-- ---------------------------------------------------------------------
create function public.archivar_lote(p_lote_id uuid)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
begin
  perform public.exigir_rol(array['jefe_seccion', 'jefe_procesos'], 'archivar lotes');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'finalizada' then
    raise exception 'Solo se pueden archivar lotes finalizados.' using errcode = 'P0001';
  end if;

  update public.lotes set archivado = true where id = p_lote_id returning * into v_lote;
  return v_lote;
end;
$$;

-- Las funciones públicas solo para usuarios con sesión
revoke execute on function
  public.crear_lote(),
  public.editar_codigo_lote(uuid, text),
  public.tomar_lote(uuid),
  public.finalizar_programacion(uuid, integer, text),
  public.lanzar_lote(uuid),
  public.avanzar_fase(uuid),
  public.previsualizar_deshacer_fase(uuid),
  public.deshacer_fase(uuid),
  public.archivar_lote(uuid)
from public, anon;

grant execute on function
  public.crear_lote(),
  public.editar_codigo_lote(uuid, text),
  public.tomar_lote(uuid),
  public.finalizar_programacion(uuid, integer, text),
  public.lanzar_lote(uuid),
  public.avanzar_fase(uuid),
  public.previsualizar_deshacer_fase(uuid),
  public.deshacer_fase(uuid),
  public.archivar_lote(uuid)
to authenticated;
