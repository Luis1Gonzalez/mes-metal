import { createClient } from '@supabase/supabase-js'
import { BACKEND_LOCAL } from './modo'
import { crearClienteLocal } from './backendLocal/cliente'

export const supabase = BACKEND_LOCAL
  ? crearClienteLocal()
  : createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
