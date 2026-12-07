-- =====================================================================
-- Esquema inicial de Production Control
-- Reconstruido a partir del código de la app (septiembre de 2026).
-- Las reglas de permisos replican src/config/permisos.js.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Perfiles y roles
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  -- null = usuario registrado sin rol asignado todavía (sin acceso a nada)
  role text check (role in ('programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos', 'operario', 'admin')),
  created_at timestamptz not null default now()
);

-- Rol del usuario con sesión. security definer para poder usarlo dentro de
-- las políticas de profiles sin recursión.
create function public.rol_actual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- ¿El usuario con sesión tiene alguno de estos roles? (el admin siempre sí)
create function public.tiene_rol(roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select role = 'admin' or role = any (roles) from public.profiles where id = auth.uid()),
    false
  )
$$;

-- Grupos de roles usados en las políticas (igual que en permisos.js)
--   OFICINA = programador, jefe_turno, jefe_seccion, jefe_procesos
create function public.es_oficina()
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.tiene_rol(array['programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos'])
$$;

-- Al registrarse un usuario se crea su perfil, sin rol (lo asigna un admin)
create function public.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nombre)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'nombre', ''), split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- ---------------------------------------------------------------------
-- Lotes
-- ---------------------------------------------------------------------
create table public.lotes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'programando', 'programado', 'finalizada')),
  creado_por uuid references public.profiles (id) on delete set null,
  programador_id uuid references public.profiles (id) on delete set null,
  fecha_inicio_programacion timestamptz,
  fecha_finalizacion timestamptz,
  fecha_completado timestamptz,
  -- puesto de la estantería donde espera el lote programado (1..27)
  puesto integer check (puesto between 1 and 27),
  escaneo_url text,
  fase_actual text,
  archivado boolean not null default false,
  created_at timestamptz not null default now()
);

create index lotes_created_at_idx on public.lotes (created_at desc);

create table public.lote_fases_historial (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lotes (id) on delete cascade,
  fase text not null,
  fecha_cambio timestamptz not null default now(),
  cambiado_por uuid references public.profiles (id) on delete set null
);

create index lote_fases_historial_lote_idx on public.lote_fases_historial (lote_id, fecha_cambio);

-- ---------------------------------------------------------------------
-- Incidencias
-- ---------------------------------------------------------------------
create table public.incidencias (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid references public.lotes (id) on delete cascade,
  fecha_reporte date not null default current_date,
  reportado_por uuid references public.profiles (id) on delete set null,
  dibujado_por text,
  responsable text,
  tiempo_resolucion_minutos integer check (tiempo_resolucion_minutos >= 0),
  descripcion text not null,
  piezas_afectadas text[] not null default '{}',
  imagenes_urls text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index incidencias_lote_idx on public.incidencias (lote_id);

-- ---------------------------------------------------------------------
-- Piezas estándar
-- ---------------------------------------------------------------------
create table public.piezas_estandar (
  id uuid primary key default gen_random_uuid(),
  codigo text not null,
  nombre text not null,
  cnc_numero text,
  imagen_url text,
  plano_url text,
  programa_cnc_url text,
  xml_url text,
  zip_url text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Herramientas y torreta
-- ---------------------------------------------------------------------
create table public.herramientas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('punzon', 'matriz')),
  codigo text not null,
  descripcion text,
  medida text,
  stock integer not null default 0 check (stock >= 0),
  stock_minimo integer not null default 0 check (stock_minimo >= 0),
  ubicacion text,
  created_at timestamptz not null default now()
);

-- Posiciones fijas de la torreta: estaciones 1..20; la 11 y la 15 son
-- multitool: la 11 con 3 subposiciones ("11-1".."11-3") y la 15 con 8 ("15-1".."15-8")
create table public.torreta_posiciones (
  id uuid primary key default gen_random_uuid(),
  numero_estacion text not null unique,
  tipo text,
  es_index boolean not null default false,
  codigo_herramienta text
);

insert into public.torreta_posiciones (numero_estacion)
select n::text from generate_series(1, 20) n where n not in (11, 15)
union all
select m.estacion || '-' || s from (values (11, 3), (15, 8)) m(estacion, subposiciones), generate_series(1, m.subposiciones) s;

-- ---------------------------------------------------------------------
-- Chapa
-- ---------------------------------------------------------------------
create table public.chapas_stock (
  id uuid primary key default gen_random_uuid(),
  material text not null,
  espesor numeric not null check (espesor > 0),
  ancho numeric not null check (ancho > 0),
  largo numeric not null check (largo > 0),
  created_at timestamptz not null default now()
);

create sequence public.chapas_retales_codigo_seq;

create table public.chapas_retales (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique
    default 'RET-' || lpad(nextval('public.chapas_retales_codigo_seq')::text, 4, '0'),
  material text not null,
  espesor numeric not null check (espesor > 0),
  ancho numeric not null check (ancho > 0),
  largo numeric not null check (largo > 0),
  cantidad integer not null default 1 check (cantidad >= 0),
  created_at timestamptz not null default now()
);

alter sequence public.chapas_retales_codigo_seq owned by public.chapas_retales.codigo;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.lotes enable row level security;
alter table public.lote_fases_historial enable row level security;
alter table public.incidencias enable row level security;
alter table public.piezas_estandar enable row level security;
alter table public.herramientas enable row level security;
alter table public.torreta_posiciones enable row level security;
alter table public.chapas_stock enable row level security;
alter table public.chapas_retales enable row level security;

-- Perfiles: cada uno ve el suyo; quien tiene rol ve todos (para mostrar nombres).
-- Cambiar roles: solo admin.
create policy "profiles: ver" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.rol_actual() is not null);

create policy "profiles: admin edita" on public.profiles
  for update to authenticated
  using (public.tiene_rol('{}'))
  with check (public.tiene_rol('{}'));

-- Lotes
create policy "lotes: ver" on public.lotes
  for select to authenticated using (public.es_oficina());

create policy "lotes: crear" on public.lotes
  for insert to authenticated
  with check (
    public.tiene_rol(array['programador', 'jefe_seccion'])
    and creado_por = auth.uid()
    and estado = 'pendiente'
  );

-- Los cambios de estado pasarán a funciones RPC; mientras tanto, oficina edita
create policy "lotes: editar" on public.lotes
  for update to authenticated
  using (public.es_oficina()) with check (public.es_oficina());

create policy "lotes: eliminar pendientes" on public.lotes
  for delete to authenticated
  using (estado = 'pendiente' and public.tiene_rol(array['programador', 'jefe_turno', 'jefe_seccion']));

create policy "historial: ver" on public.lote_fases_historial
  for select to authenticated using (public.es_oficina());

create policy "historial: registrar" on public.lote_fases_historial
  for insert to authenticated
  with check (public.tiene_rol(array['jefe_turno', 'jefe_procesos']) and cambiado_por = auth.uid());

-- Incidencias: oficina ve, crea (a su nombre) y elimina
create policy "incidencias: ver" on public.incidencias
  for select to authenticated using (public.es_oficina());

create policy "incidencias: crear" on public.incidencias
  for insert to authenticated
  with check (public.es_oficina() and reportado_por = auth.uid());

create policy "incidencias: editar" on public.incidencias
  for update to authenticated using (public.es_oficina()) with check (public.es_oficina());

create policy "incidencias: eliminar" on public.incidencias
  for delete to authenticated using (public.es_oficina());

-- Piezas, herramientas y torreta: oficina ve y gestiona
create policy "piezas: ver" on public.piezas_estandar
  for select to authenticated using (public.es_oficina());
create policy "piezas: gestionar" on public.piezas_estandar
  for all to authenticated using (public.es_oficina()) with check (public.es_oficina());

create policy "herramientas: ver" on public.herramientas
  for select to authenticated using (public.es_oficina());
create policy "herramientas: gestionar" on public.herramientas
  for all to authenticated using (public.es_oficina()) with check (public.es_oficina());

create policy "torreta: ver" on public.torreta_posiciones
  for select to authenticated using (public.es_oficina());
-- las posiciones son fijas: solo se editan, no se crean ni borran
create policy "torreta: editar" on public.torreta_posiciones
  for update to authenticated using (public.es_oficina()) with check (public.es_oficina());

-- Chapa: oficina y operario la ven; stock lo gestionan programador y jefe de
-- sección; retales, además, el operario de punzonadora
create policy "chapas_stock: ver" on public.chapas_stock
  for select to authenticated using (public.es_oficina() or public.tiene_rol(array['operario']));
create policy "chapas_stock: gestionar" on public.chapas_stock
  for all to authenticated
  using (public.tiene_rol(array['programador', 'jefe_seccion']))
  with check (public.tiene_rol(array['programador', 'jefe_seccion']));

create policy "chapas_retales: ver" on public.chapas_retales
  for select to authenticated using (public.es_oficina() or public.tiene_rol(array['operario']));
create policy "chapas_retales: gestionar" on public.chapas_retales
  for all to authenticated
  using (public.tiene_rol(array['programador', 'jefe_seccion', 'operario']))
  with check (public.tiene_rol(array['programador', 'jefe_seccion', 'operario']));

-- =====================================================================
-- Storage: buckets públicos de lectura (la app usa getPublicUrl);
-- subir archivos solo con sesión y rol de oficina
-- =====================================================================
insert into storage.buckets (id, name, public)
values
  ('incidencias', 'incidencias', true),
  ('lotes-escaneos', 'lotes-escaneos', true),
  ('piezas-estandar', 'piezas-estandar', true);

create policy "storage: oficina sube archivos" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('incidencias', 'lotes-escaneos', 'piezas-estandar') and public.es_oficina());

create policy "storage: oficina gestiona archivos" on storage.objects
  for update to authenticated
  using (bucket_id in ('incidencias', 'lotes-escaneos', 'piezas-estandar') and public.es_oficina());

create policy "storage: oficina borra archivos" on storage.objects
  for delete to authenticated
  using (bucket_id in ('incidencias', 'lotes-escaneos', 'piezas-estandar') and public.es_oficina());
