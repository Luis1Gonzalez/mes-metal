-- =====================================================================
-- Datos de ejemplo (solo desarrollo local: se carga con `supabase db reset`)
-- Personas y datos inventados. Contraseña de todos los usuarios: demo1234
-- =====================================================================

-- ---------------------------------------------------------------------
-- Usuarios demo, uno por rol (mismos que la demo del navegador)
-- ---------------------------------------------------------------------
create temporary table usuarios_demo (id uuid, email text, nombre text, role text);

insert into usuarios_demo values
  ('00000000-0000-4000-a000-000000000001', 'programador@demo.local',  'Laura Martín',  'programador'),
  ('00000000-0000-4000-a000-000000000002', 'programador2@demo.local', 'Javier Ruiz',   'programador'),
  ('00000000-0000-4000-a000-000000000003', 'jefeseccion@demo.local',  'Marta Gómez',   'jefe_seccion'),
  ('00000000-0000-4000-a000-000000000004', 'jefeturno@demo.local',    'Carlos Pérez',  'jefe_turno'),
  ('00000000-0000-4000-a000-000000000005', 'jefeprocesos@demo.local', 'Sergio López',  'jefe_procesos'),
  ('00000000-0000-4000-a000-000000000006', 'operario@demo.local',     'Andrés Vidal',  'operario'),
  ('00000000-0000-4000-a000-000000000007', 'admin@demo.local',        'Elena Navarro', 'admin');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}', jsonb_build_object('nombre', nombre), now(), now(),
  '', '', '', ''
from usuarios_demo;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from usuarios_demo;

-- El trigger ya creó los perfiles (sin rol); se asigna el rol de cada uno
update public.profiles p
set role = u.role
from usuarios_demo u
where p.id = u.id;
