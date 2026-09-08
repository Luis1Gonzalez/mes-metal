// TEMPORAL: mientras no exista Auth, todas las acciones del sistema
// (crear lotes, autoasignarse, reportar incidencias) se registran
// a nombre de este usuario de prueba (usuario demo).
// Cuando conectemos login real, esto se reemplaza por el id del
// usuario con la sesión iniciada (ej: desde useAuth()).
export const USUARIO_TEMPORAL_ID = 'eed516aa-a615-481c-9ff6-d470c85a315c'