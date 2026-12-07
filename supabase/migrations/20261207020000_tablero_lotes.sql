-- =====================================================================
-- Tablero de lotes: prioridad manual, programadores involucrados,
-- notas por fase y color de cada fase
-- =====================================================================

-- ---------------------------------------------------------------------
-- Color de la etiqueta de cada fase (hex)
-- ---------------------------------------------------------------------
alter table public.fases_produccion add column color text not null default '#64748b';

update public.fases_produccion f set color = c.color
from (values
  ('Pendiente',    '#7c3aed'),
  ('Devanado',     '#2563eb'),
  ('Punzonado',    '#0891b2'),
  ('Plegado',      '#0d9488'),
  ('Pegamento',    '#65a30d'),
  ('Soldadura',    '#ca8a04'),
  ('Pintura',      '#ea580c'),
  ('Montaje',      '#dc2626'),
  ('Verificación', '#db2777'),
  ('Almacén',      '#475569'),
  ('Despacho',     '#16a34a')
) c(nombre, color)
where f.nombre = c.nombre;

-- ---------------------------------------------------------------------
-- Prioridad manual (menor = antes). Los lotes nuevos van al final.
-- ---------------------------------------------------------------------
alter table public.lotes add column prioridad integer;

update public.lotes l set prioridad = o.n
from (select id, row_number() over (order by created_at) as n from public.lotes) o
where l.id = o.id;

alter table public.lotes alter column prioridad set not null;
create index lotes_prioridad_idx on public.lotes (prioridad);

create or replace function public.crear_lote()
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

  perform pg_advisory_xact_lock(hashtext(v_prefijo));

  select coalesce(max(substring(codigo from length(v_prefijo) + 1)::integer), 0) + 1
    into v_numero
    from public.lotes
    where codigo like v_prefijo || '%'
      and substring(codigo from length(v_prefijo) + 1) ~ '^\d+$';

  insert into public.lotes (codigo, estado, creado_por, prioridad)
  values (
    v_prefijo || v_numero, 'pendiente', auth.uid(),
    (select coalesce(max(prioridad), 0) + 1 from public.lotes)
  )
  returning * into v_lote;

  return v_lote;
end;
$$;

-- Reordena los lotes indicados: reciben, en el nuevo orden, las mismas
-- prioridades que ya tenían entre ellos. Los lotes no incluidos (ocultos por
-- un filtro) no se mueven.
create function public.reordenar_lotes(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_rol(array['jefe_seccion'], 'cambiar la prioridad de los lotes');

  if (select count(*) from public.lotes where id = any (p_ids)) <> cardinality(p_ids)
     or cardinality(p_ids) <> (select count(distinct x) from unnest(p_ids) x) then
    raise exception 'La lista de lotes no es válida.' using errcode = 'P0001';
  end if;

  perform 1 from public.lotes where id = any (p_ids) for update;

  update public.lotes l
  set prioridad = n.prioridad
  from (
    select nuevo.id, viejo.prioridad
    from unnest(p_ids) with ordinality as nuevo(id, pos)
    join (
      select prioridad, row_number() over (order by prioridad) as pos
      from public.lotes where id = any (p_ids)
    ) viejo using (pos)
  ) n
  where l.id = n.id;
end;
$$;

-- ---------------------------------------------------------------------
-- Programadores involucrados (informativo: no da permisos sobre el lote)
-- ---------------------------------------------------------------------
create table public.lote_involucrados (
  lote_id uuid not null references public.lotes (id) on delete cascade,
  usuario_id uuid not null references public.profiles (id) on delete cascade,
  primary key (lote_id, usuario_id)
);

alter table public.lote_involucrados enable row level security;

create policy "involucrados: ver" on public.lote_involucrados
  for select to authenticated using (public.es_oficina());

-- Sustituye la lista de involucrados. Solo quien programa el lote, mientras lo programa.
create function public.establecer_involucrados(p_lote_id uuid, p_usuarios uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'involucrar programadores');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'programando' then
    raise exception 'Solo se puede involucrar a otros mientras el lote se está programando.' using errcode = 'P0001';
  end if;
  if v_lote.programador_id is distinct from auth.uid() and public.rol_actual() <> 'admin' then
    raise exception 'Solo quien programa el lote puede involucrar a otros.' using errcode = '42501';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_usuarios, '{}')) u
    where u = v_lote.programador_id
       or not exists (select 1 from public.profiles p where p.id = u and p.role in ('programador', 'jefe_seccion'))
  ) then
    raise exception 'Solo se puede involucrar a otros programadores.' using errcode = 'P0001';
  end if;

  delete from public.lote_involucrados where lote_id = p_lote_id;
  insert into public.lote_involucrados (lote_id, usuario_id)
  select distinct p_lote_id, u from unnest(coalesce(p_usuarios, '{}')) u;
end;
$$;

-- ---------------------------------------------------------------------
-- Notas por fase (jefes de turno, sección y procesos)
-- ---------------------------------------------------------------------
create table public.lote_notas (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lotes (id) on delete cascade,
  -- fase en la que estaba el lote al escribir la nota (null = fuera de producción)
  fase text references public.fases_produccion (nombre) on update cascade,
  autor_id uuid references public.profiles (id) on delete set null,
  texto text not null check (btrim(texto) <> ''),
  created_at timestamptz not null default now(),
  editado_at timestamptz
);

create index lote_notas_lote_idx on public.lote_notas (lote_id, created_at);

alter table public.lote_notas enable row level security;

create policy "notas: ver" on public.lote_notas
  for select to authenticated
  using (public.tiene_rol(array['jefe_turno', 'jefe_seccion', 'jefe_procesos']));

create function public.crear_nota_lote(p_lote_id uuid, p_texto text)
returns public.lote_notas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_nota public.lote_notas;
begin
  perform public.exigir_rol(array['jefe_turno', 'jefe_seccion', 'jefe_procesos'], 'escribir notas');
  select * into v_lote from public.lotes where id = p_lote_id;
  if not found then
    raise exception 'El lote no existe.' using errcode = 'P0002';
  end if;
  if btrim(coalesce(p_texto, '')) = '' then
    raise exception 'La nota no puede estar vacía.' using errcode = 'P0001';
  end if;

  insert into public.lote_notas (lote_id, fase, autor_id, texto)
  values (p_lote_id, case when v_lote.estado = 'finalizada' then null else v_lote.fase_actual end, auth.uid(), btrim(p_texto))
  returning * into v_nota;
  return v_nota;
end;
$$;

-- Editar: solo el autor (o admin). La fase y el autor no cambian.
create function public.editar_nota_lote(p_nota_id uuid, p_texto text)
returns public.lote_notas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nota public.lote_notas;
begin
  perform public.exigir_rol(array['jefe_turno', 'jefe_seccion', 'jefe_procesos'], 'editar notas');
  select * into v_nota from public.lote_notas where id = p_nota_id for update;
  if not found then
    raise exception 'La nota no existe.' using errcode = 'P0002';
  end if;
  if v_nota.autor_id is distinct from auth.uid() and public.rol_actual() <> 'admin' then
    raise exception 'Solo quien escribió la nota puede editarla.' using errcode = '42501';
  end if;
  if btrim(coalesce(p_texto, '')) = '' then
    raise exception 'La nota no puede estar vacía.' using errcode = 'P0001';
  end if;

  update public.lote_notas set texto = btrim(p_texto), editado_at = now()
  where id = p_nota_id returning * into v_nota;
  return v_nota;
end;
$$;

revoke execute on function
  public.reordenar_lotes(uuid[]),
  public.establecer_involucrados(uuid, uuid[]),
  public.crear_nota_lote(uuid, text),
  public.editar_nota_lote(uuid, text)
from public, anon;

grant execute on function
  public.reordenar_lotes(uuid[]),
  public.establecer_involucrados(uuid, uuid[]),
  public.crear_nota_lote(uuid, text),
  public.editar_nota_lote(uuid, text)
to authenticated;
