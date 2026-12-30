-- =====================================================================
-- Incidencias: solo quien la creó (o un admin) puede editarla.
-- Ver, crear y eliminar no cambian.
-- =====================================================================

drop policy "incidencias: editar" on public.incidencias;

create policy "incidencias: editar" on public.incidencias
  for update to authenticated
  using (public.es_oficina() and (reportado_por = auth.uid() or public.rol_actual() = 'admin'))
  with check (public.es_oficina() and (reportado_por = auth.uid() or public.rol_actual() = 'admin'));
