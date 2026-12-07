-- =====================================================================
-- Incidencias: catálogo de ingenieros ("Dibujado por" y "Responsable")
-- y edición de incidencias sin poder cambiar quién la reportó
-- =====================================================================

create table public.ingenieros (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  -- desactivado = ya no se ofrece al crear incidencias, pero se conserva en las antiguas
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index ingenieros_nombre_key on public.ingenieros (lower(btrim(nombre)));

alter table public.ingenieros enable row level security;

create policy "ingenieros: ver" on public.ingenieros
  for select to authenticated using (public.es_oficina());

-- Gestionan el catálogo los programadores (incidencia:gestionar_ingenieros)
create policy "ingenieros: crear" on public.ingenieros
  for insert to authenticated with check (public.tiene_rol(array['programador']));
create policy "ingenieros: editar" on public.ingenieros
  for update to authenticated
  using (public.tiene_rol(array['programador'])) with check (public.tiene_rol(array['programador']));
-- Solo se puede borrar si no aparece en ninguna incidencia (la FK lo impide);
-- si aparece, se desactiva
create policy "ingenieros: borrar" on public.ingenieros
  for delete to authenticated using (public.tiene_rol(array['programador']));

-- ---------------------------------------------------------------------
-- Incidencias: de texto libre a referencias al catálogo
-- ---------------------------------------------------------------------
insert into public.ingenieros (nombre)
select distinct on (lower(btrim(n))) btrim(n)
from (
  select dibujado_por as n from public.incidencias
  union all
  select responsable from public.incidencias
) nombres
where n is not null and btrim(n) <> ''
order by lower(btrim(n)), btrim(n);

alter table public.incidencias
  add column dibujado_por_id uuid references public.ingenieros (id) on delete restrict,
  add column responsable_id uuid references public.ingenieros (id) on delete restrict;

update public.incidencias i set
  dibujado_por_id = (select id from public.ingenieros g where lower(g.nombre) = lower(btrim(i.dibujado_por))),
  responsable_id = (select id from public.ingenieros g where lower(g.nombre) = lower(btrim(i.responsable)));

alter table public.incidencias drop column dibujado_por, drop column responsable;

create index incidencias_dibujado_idx on public.incidencias (dibujado_por_id);
create index incidencias_responsable_idx on public.incidencias (responsable_id);

-- Al editar no cambia quién la reportó ni cuándo se creó
create function public.proteger_autoria_incidencia()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.reportado_por := old.reportado_por;
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger proteger_autoria
  before update on public.incidencias
  for each row execute function public.proteger_autoria_incidencia();
