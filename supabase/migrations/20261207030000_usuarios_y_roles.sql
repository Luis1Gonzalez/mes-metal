-- =====================================================================
-- Gestión de usuarios: el admin lista usuarios y asigna roles por RPC
-- =====================================================================

-- Los roles solo se cambian con asignar_rol (ya no por update directo)
drop policy "profiles: admin edita" on public.profiles;

-- Usuarios con su email (que vive en auth.users), solo para el admin
create function public.listar_usuarios()
returns table (
  id uuid,
  nombre text,
  email text,
  role text,
  created_at timestamptz,
  ultimo_acceso timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_rol('{}', 'gestionar usuarios');

  return query
  select p.id, p.nombre, u.email::text, p.role, p.created_at, u.last_sign_in_at
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.role is not null, p.nombre;
end;
$$;

-- Asignar rol (null = quitar acceso). Un admin no puede cambiarse a sí mismo,
-- para que nunca se quede la aplicación sin administrador por error.
create function public.asignar_rol(p_usuario_id uuid, p_rol text)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.profiles;
begin
  perform public.exigir_rol('{}', 'asignar roles');

  if p_usuario_id = auth.uid() then
    raise exception 'No puedes cambiar tu propio rol.' using errcode = 'P0001';
  end if;
  if p_rol is not null
     and p_rol not in ('programador', 'jefe_turno', 'jefe_seccion', 'jefe_procesos', 'operario', 'admin') then
    raise exception 'Rol no válido: %.', p_rol using errcode = 'P0001';
  end if;

  update public.profiles set role = p_rol where id = p_usuario_id returning * into v_perfil;
  if not found then
    raise exception 'El usuario no existe.' using errcode = 'P0002';
  end if;
  return v_perfil;
end;
$$;

revoke execute on function public.listar_usuarios(), public.asignar_rol(uuid, text) from public, anon;
grant execute on function public.listar_usuarios(), public.asignar_rol(uuid, text) to authenticated;
