// Almacenamiento de archivos (sustituye a Supabase Storage).
// Los archivos se guardan en el navegador como data URL. En la base de
// datos se guarda una referencia "localfile://bucket/ruta", y al leer se
// traduce a una URL blob: que el navegador puede abrir en otra pestaña.

const PREFIJO_CLAVE = 'pp-demo-archivo:'
export const PREFIJO_REF = 'localfile://'

const enMemoria = new Map() // ref -> dataURL (si no cupo en localStorage)
const blobPorRef = new Map() // ref -> blob URL
const refPorBlob = new Map() // blob URL -> ref

const leerComoDataUrl = async (archivo) => {
  const bytes = new Uint8Array(await archivo.arrayBuffer())
  let binario = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return `data:${archivo.type || 'application/octet-stream'};base64,${btoa(binario)}`
}

export const guardarArchivo = async (bucket, ruta, archivo) => {
  const ref = `${PREFIJO_REF}${bucket}/${ruta}`
  const dataUrl = await leerComoDataUrl(archivo)
  try {
    localStorage.setItem(PREFIJO_CLAVE + ref, dataUrl)
  } catch {
    // Sin espacio en localStorage: el archivo dura hasta recargar la página
    enMemoria.set(ref, dataUrl)
  }
  return ref
}

const dataUrlABlobUrl = (dataUrl) => {
  const [cabecera, datos] = dataUrl.split(',')
  const tipo = cabecera.match(/data:([^;]+)/)?.[1] ?? 'application/octet-stream'
  const binario = atob(datos)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return URL.createObjectURL(new Blob([bytes], { type: tipo }))
}

const resolverRef = (ref) => {
  if (blobPorRef.has(ref)) return blobPorRef.get(ref)
  const dataUrl = localStorage.getItem(PREFIJO_CLAVE + ref) ?? enMemoria.get(ref)
  if (!dataUrl) return null
  const blobUrl = dataUrlABlobUrl(dataUrl)
  blobPorRef.set(ref, blobUrl)
  refPorBlob.set(blobUrl, ref)
  return blobUrl
}

// Recorre un valor (fila, array, string) y sustituye referencias por URLs abribles
export const refsAUrls = (valor) => {
  if (typeof valor === 'string') {
    return valor.startsWith(PREFIJO_REF) ? resolverRef(valor) : valor
  }
  if (Array.isArray(valor)) return valor.map(refsAUrls)
  return valor
}

// Al escribir, si la app devuelve una URL blob que salió de aquí, se guarda la referencia
export const urlsARefs = (valor) => {
  if (typeof valor === 'string') return refPorBlob.get(valor) ?? valor
  if (Array.isArray(valor)) return valor.map(urlsARefs)
  return valor
}

export const borrarTodosLosArchivos = () => {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIJO_CLAVE))
    .forEach((k) => localStorage.removeItem(k))
  enMemoria.clear()
}

export const crearStorage = () => ({
  from: (bucket) => ({
    upload: async (ruta, archivo) => {
      try {
        await guardarArchivo(bucket, ruta, archivo)
        return { data: { path: ruta }, error: null }
      } catch (err) {
        return { data: null, error: { message: err.message } }
      }
    },
    getPublicUrl: (ruta) => ({
      data: { publicUrl: `${PREFIJO_REF}${bucket}/${ruta}` },
    }),
  }),
})
