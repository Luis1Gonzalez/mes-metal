-- =====================================================================
-- Dejar el lote: quien lo está programando lo devuelve a "pendiente"
-- para que otro se lo pida. Se quitan los involucrados.
-- =====================================================================

create function public.dejar_lote(p_lote_id uuid)
returns public.lotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote public.lotes;
begin
  perform public.exigir_rol(array['programador', 'jefe_seccion'], 'dejar lotes');
  v_lote := public.lote_para_cambio(p_lote_id);

  if v_lote.estado <> 'programando' then
    raise exception 'Solo se puede dejar un lote que se está programando.' using errcode = 'P0001';
  end if;
  if v_lote.programador_id is distinct from auth.uid() and public.rol_actual() <> 'admin' then
    raise exception 'Solo quien programa el lote puede dejarlo.' using errcode = '42501';
  end if;

  delete from public.lote_involucrados where lote_id = p_lote_id;

  update public.lotes
  set estado = 'pendiente', programador_id = null, fecha_inicio_programacion = null
  where id = p_lote_id
  returning * into v_lote;
  return v_lote;
end;
$$;

revoke execute on function public.dejar_lote(uuid) from public, anon;
grant execute on function public.dejar_lote(uuid) to authenticated;
