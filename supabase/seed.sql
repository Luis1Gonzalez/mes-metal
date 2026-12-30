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

-- =====================================================================
-- Datos de ejemplo (fechas relativas a hoy, para que siempre parezcan
-- recientes). Mismos datos que la demo del navegador.
-- =====================================================================
do $$
declare
  u_laura   uuid := '00000000-0000-4000-a000-000000000001';
  u_javier  uuid := '00000000-0000-4000-a000-000000000002';
  u_marta   uuid := '00000000-0000-4000-a000-000000000003';
  u_carlos  uuid := '00000000-0000-4000-a000-000000000004';
  u_sergio  uuid := '00000000-0000-4000-a000-000000000005';
  v_lote    record;
  v_fase    record;
  v_n       integer;
  v_horas   numeric;
  v_paso    numeric;
  v_orden_final integer;
begin
  -- -------------------------------------------------------------------
  -- Lotes: (clave, estado, programador, horas desde creación, fase final,
  --        horas en producción, puesto, días desde completado, archivado)
  -- -------------------------------------------------------------------
  create temporary table lotes_semilla (
    clave text, estado text, programador uuid, creado_hace interval, fase text,
    horas_produccion numeric, puesto integer, completado_hace interval, archivado boolean
  );
  insert into lotes_semilla values
    ('P1', 'pendiente',   null,     '3 hours',  null,        null, null, null, false),
    ('P2', 'pendiente',   null,     '20 hours', null,        null, null, null, false),
    ('G1', 'programando', u_laura,  '1 day',    null,        null, null, null, false),
    ('G2', 'programando', u_javier, '2 days',   null,        null, null, null, false),
    ('E1', 'programado',  u_laura,  '3 days',   null,        null, 4,    null, false),
    ('E2', 'programado',  u_javier, '4 days',   null,        null, 11,   null, false),
    ('F1', 'programado',  u_laura,  '6 days',   'Pendiente', 6,    null, null, false),
    ('F2', 'programado',  u_javier, '7 days',   'Plegado',   40,   null, null, false),
    ('F3', 'programado',  u_laura,  '9 days',   'Pintura',   90,   null, null, false),
    ('T1', 'finalizada',  u_laura,  '13 days',  'Despacho',  240,  null, '4 days',  false),
    ('T2', 'finalizada',  u_laura,  '21 days',  'Despacho',  432,  null, '12 days', true),
    ('T3', 'finalizada',  u_javier, '54 days',  'Despacho',  1224, null, '45 days', false);

  create temporary table claves_lote (clave text primary key, id uuid);

  v_n := 0;
  for v_lote in select * from lotes_semilla order by creado_hace desc loop
    v_n := v_n + 1;
    with nuevo as (
      insert into public.lotes (
        codigo, estado, creado_por, programador_id, fecha_inicio_programacion, fecha_finalizacion,
        fecha_completado, puesto, escaneo_url, fase_actual, archivado, prioridad, created_at
      ) values (
        -- código provisional: se pone el definitivo (LOTE DDMMAA-N) más abajo
        'SEMILLA-' || v_lote.clave,
        v_lote.estado, u_marta, v_lote.programador,
        case when v_lote.programador is not null then now() - v_lote.creado_hace + interval '2 hours' end,
        case when v_lote.estado in ('programado', 'finalizada') then now() - v_lote.creado_hace + interval '20 hours' end,
        now() - v_lote.completado_hace,
        v_lote.puesto, null, v_lote.fase, v_lote.archivado, v_n, now() - v_lote.creado_hace
      ) returning id
    )
    insert into claves_lote select v_lote.clave, id from nuevo;

    -- Historial de fases hasta la fase actual, repartido en las horas de producción
    if v_lote.fase is not null then
      v_horas := v_lote.horas_produccion;
      select orden into v_orden_final from public.fases_produccion where nombre = v_lote.fase;
      v_paso := v_horas / (v_orden_final + 0.5);
      for v_fase in select nombre, orden from public.fases_produccion where orden <= v_orden_final order by orden loop
        insert into public.lote_fases_historial (lote_id, fase, fecha_cambio, cambiado_por)
        values (
          (select id from claves_lote where clave = v_lote.clave), v_fase.nombre,
          coalesce(now() - v_lote.completado_hace, now()) - make_interval(secs => (v_horas - (v_fase.orden - 1) * v_paso) * 3600),
          case when v_fase.orden = 1 then u_carlos else (array[u_carlos, u_sergio])[1 + v_fase.orden % 2] end
        );
      end loop;
    end if;
  end loop;

  -- Códigos definitivos: LOTE + fecha de creación (DDMMAA) + nº del día
  update public.lotes l set codigo = 'LOTE ' || to_char(l.created_at at time zone 'Europe/Madrid', 'DDMMYY') || '-' || n.num
  from (
    select id, row_number() over (
      partition by to_char(created_at at time zone 'Europe/Madrid', 'DDMMYY') order by created_at
    ) as num
    from public.lotes where codigo like 'SEMILLA-%'
  ) n
  where l.id = n.id;

  insert into public.lote_involucrados (lote_id, usuario_id)
  values ((select id from claves_lote where clave = 'G1'), u_javier);

  insert into public.lote_notas (lote_id, fase, autor_id, texto, created_at) values
    ((select id from claves_lote where clave = 'F2'), 'Punzonado', u_carlos, 'Bobina de 1,2 mm a punto de acabarse, avisado almacén.', now() - interval '30 hours'),
    ((select id from claves_lote where clave = 'F2'), 'Plegado', u_marta, 'Revisar cotas de las piezas 14 a 16 antes de seguir.', now() - interval '3 hours'),
    ((select id from claves_lote where clave = 'F3'), 'Pintura', u_sergio, 'Color RAL 7035 confirmado con el cliente.', now() - interval '10 hours');

  -- -------------------------------------------------------------------
  -- Ingenieros e incidencias
  -- -------------------------------------------------------------------
  insert into public.ingenieros (nombre, activo) values
    ('Nuria Blanco', true), ('Hugo Ferrer', true), ('Laura Martín', true),
    ('Javier Ruiz', true), ('Marta Gómez', true), ('Rubén Castillo', false);

  insert into public.incidencias (lote_id, fecha_reporte, reportado_por, dibujado_por_id, responsable_id, tiempo_resolucion_minutos, descripcion, piezas_afectadas, created_at)
  select (select id from claves_lote where clave = i.clave), (now() - i.hace)::date, i.reporta,
         (select id from public.ingenieros where nombre = i.dibujo), (select id from public.ingenieros where nombre = i.responsable),
         i.minutos, i.descripcion, i.piezas, now() - i.hace
  from (values
    ('T3', interval '50 days', u_carlos, 'Hugo Ferrer', 'Laura Martín', 45, 'Error de posicionamiento en punzón de estación 12, requiere ajuste en el programa.', array['PZ-1027-A', 'PZ-1028-A']),
    ('F2', interval '1 day',   u_carlos, 'Nuria Blanco',  'Nuria Blanco',   null, 'Cota de plegado incorrecta en el plano recibido de Ingeniería.', array['PZ-2014-B']),
    ('F3', interval '3 days',  u_marta,  'Hugo Ferrer', 'Javier Ruiz',  30, 'Referencia de material no coincide con la ficha técnica.', array['PZ-2019-B', 'PZ-2020-B', 'PZ-2021-B']),
    ('T1', interval '9 days',  u_laura,  'Nuria Blanco',  'Marta Gómez',  120, 'Pieza con medida distinta a la especificada en el pedido original.', array['PZ-1903-C'])
  ) as i(clave, hace, reporta, dibujo, responsable, minutos, descripcion, piezas);

  -- -------------------------------------------------------------------
  -- Piezas estándar, herramientas y torreta
  -- -------------------------------------------------------------------
  insert into public.piezas_estandar (codigo, nombre, cnc_numero) values
    ('PE-001', 'Pletina perforada estándar', 'CNC-1021'),
    ('PE-002', 'Refuerzo de anclaje', 'CNC-1034'),
    ('PE-003', 'Panel lateral 2100', 'CNC-1102'),
    ('PE-004', 'Escuadra de montaje', 'CNC-1150'),
    ('PE-005', 'Tapa registro 300x300', 'CNC-1203');

  insert into public.herramientas (tipo, codigo, descripcion, medida, stock, stock_minimo, ubicacion) values
    ('punzon', 'P-RD-10', 'Redondo', 'Ø10', 4, 2, 'Armario A1'),
    ('punzon', 'P-RD-6', 'Redondo', 'Ø6', 2, 3, 'Armario A1'),
    ('punzon', 'P-CU-20', 'Cuadrado', '20x20', 3, 1, 'Armario A2'),
    ('punzon', 'P-OB-30', 'Oblongo', '30x8', 2, 1, 'Armario A2'),
    ('punzon', 'P-RE-50', 'Rectangular', '50x5', 1, 1, 'Armario A3'),
    ('punzon', 'P-RD-3', 'Redondo (multitool)', 'Ø3', 2, 1, 'Cajón MT'),
    ('punzon', 'P-RD-4', 'Redondo (multitool)', 'Ø4', 2, 1, 'Cajón MT'),
    ('punzon', 'P-RD-5', 'Redondo (multitool)', 'Ø5', 1, 1, 'Cajón MT'),
    ('matriz', 'M-RD-10', 'Redonda', 'Ø10,2', 3, 2, 'Armario B1'),
    ('matriz', 'M-RD-6', 'Redonda', 'Ø6,2', 2, 2, 'Armario B1'),
    ('matriz', 'M-CU-20', 'Cuadrada', '20,2x20,2', 2, 1, 'Armario B2'),
    ('matriz', 'M-OB-30', 'Oblonga', '30,2x8,2', 1, 1, 'Armario B2');

  update public.torreta_posiciones t set
    tipo = case when t.numero_estacion like '%-%' then 'MT'
                when t.numero_estacion::int % 5 = 0 then 'C'
                when t.numero_estacion::int % 2 = 0 then 'B' else 'A' end,
    es_index = t.numero_estacion in ('5', '20'),
    herramienta_id = (select id from public.herramientas h where h.codigo = m.codigo)
  from (values
    ('1', 'P-RD-10'), ('2', 'P-CU-20'), ('3', 'P-OB-30'), ('5', 'P-RE-50'), ('6', 'P-RD-6'),
    ('8', 'P-RD-10'), ('10', 'P-CU-20'), ('13', 'P-OB-30'), ('17', 'P-RD-6'),
    ('11-1', 'P-RD-3'), ('11-2', 'P-RD-4'), ('15-1', 'P-RD-3'), ('15-2', 'P-RD-4'), ('15-3', 'P-RD-5'),
    ('4', null), ('7', null), ('9', null), ('12', null), ('14', null), ('16', null), ('18', null), ('19', null), ('20', null),
    ('11-3', null), ('15-4', null), ('15-5', null), ('15-6', null), ('15-7', null), ('15-8', null)
  ) as m(estacion, codigo)
  where t.numero_estacion = m.estacion;

  -- -------------------------------------------------------------------
  -- Chapa y retales
  -- -------------------------------------------------------------------
  insert into public.chapas_stock (material, espesor, ancho, largo) values
    ('Acero galvanizado', 0.8, 1250, 2500), ('Acero galvanizado', 1.2, 1250, 2500),
    ('Acero galvanizado', 1.5, 1500, 3000), ('Acero inoxidable', 1, 1250, 2500),
    ('Acero inoxidable', 1.5, 1500, 3000), ('Aluminio', 2, 1250, 2500);

  insert into public.chapas_retales (material, espesor, ancho, largo, cantidad, created_at) values
    ('Acero galvanizado', 1.2, 600, 1100, 3, now() - interval '10 days'),
    ('Acero galvanizado', 1.2, 400, 900, 1, now() - interval '9 days'),
    ('Acero galvanizado', 1.5, 750, 1500, 2, now() - interval '8 days'),
    ('Acero inoxidable', 1, 500, 800, 4, now() - interval '7 days'),
    ('Aluminio', 2, 300, 1200, 1, now() - interval '6 days');

  -- -------------------------------------------------------------------
  -- Consumibles y peticiones (los triggers generan sus avisos)
  -- -------------------------------------------------------------------
  insert into public.consumibles (nombre, unidad, stock, favorito, stock_minimo) values
    ('Folios A4', 'cajas', 2, true, 3),
    ('Tóner impresora oficina', 'unidades', 1, true, 1),
    ('Cinta de embalar', 'rollos', 6, true, 2),
    ('Rotuladores permanentes', 'cajas', 1, false, null),
    ('Etiquetas adhesivas', 'rollos', 4, false, null),
    ('Guantes de trabajo', 'cajas', 3, true, 1);

  insert into public.peticiones_consumible (consumible_id, cantidad, estado, solicitado_por, pedido_por, pedido_at, recibido_por, recibido_at, created_at)
  select (select id from public.consumibles where nombre = p.nombre), p.cantidad, p.estado, p.quien,
         case when p.estado <> 'a_pedir' then u_marta end,
         case when p.estado <> 'a_pedir' then now() - p.hace + interval '2 hours' end,
         case when p.estado = 'recibido' then u_marta end,
         case when p.estado = 'recibido' then now() - p.hace + interval '20 hours' end,
         now() - p.hace
  from (values
    ('Folios A4', 5, 'a_pedir', u_laura, interval '2 hours'),
    ('Rotuladores permanentes', 2, 'a_pedir', u_carlos, interval '26 hours'),
    ('Tóner impresora oficina', 2, 'pedido', u_javier, interval '50 hours'),
    ('Cinta de embalar', 6, 'recibido', u_sergio, interval '100 hours')
  ) as p(nombre, cantidad, estado, quien, hace);

  -- Los avisos de los datos de ejemplo no se muestran como nuevos
  delete from public.avisos;

  drop table lotes_semilla;
  drop table claves_lote;
end;
$$;
