-- =====================================================================
-- Nota al cerrar una fase
--   - avanzar_fase acepta una nota opcional. Se guarda con la fase que se
--     cierra (no la siguiente) y en la misma transacción que el avance.
--   - Las notas de los lotes las ve toda la oficina (antes solo los jefes).
--     Escribirlas sueltas y editarlas sigue siendo cosa de los jefes.
-- =====================================================================

drop function public.avanzar_fase(uuid);

create function public.avanzar_fase(p_lote_id uuid, p_nota text default null)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
  v_fase_cerrada text;
  v_siguiente text;
begin
  perform public.exigir_rol(array['jefe_turno', 'jefe_procesos'], 'avanzar fases');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.fase_actual is null or v_lote.estado = 'finalizada' then
    raise exception 'El lote no está en producción.' using errcode = 'P0001';
  end if;

  v_fase_cerrada := v_lote.fase_actual;
  v_siguiente := public.fase_siguiente(v_fase_cerrada);

  if btrim(coalesce(p_nota, '')) <> '' then
    insert into public.lote_notas (lote_id, fase, autor_id, texto)
    values (p_lote_id, v_fase_cerrada, auth.uid(), btrim(p_nota));
  end if;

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

revoke execute on function public.avanzar_fase(uuid, text) from public, anon;
grant execute on function public.avanzar_fase(uuid, text) to authenticated;

drop policy "notas: ver" on public.lote_notas;
create policy "notas: ver" on public.lote_notas
  for select to authenticated
  using (public.es_oficina());
