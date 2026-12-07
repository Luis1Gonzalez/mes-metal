import { useMemo, useRef, useState } from 'react'
import { Plus, CheckCircle2 } from 'lucide-react'

// Alta rápida de retales desde la punzonadora: tras añadir, conserva material
// y espesor y vuelve al ancho, para encadenar varias altas seguidas.
// Si el retal ya existe con esas medidas, el servidor suma la cantidad.
const RetalAltaRapida = ({ materiales, espesoresPorMaterial, onAlta }) => {
  const [material, setMaterial] = useState(materiales[0] ?? '')
  const [espesor, setEspesor] = useState('')
  const [ancho, setAncho] = useState('')
  const [largo, setLargo] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState(null)
  const refAncho = useRef(null)

  const espesores = useMemo(() => espesoresPorMaterial.get(material) ?? [], [espesoresPorMaterial, material])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setGuardando(true)
    setAviso(null)
    const resultado = await onAlta({
      p_material: material,
      p_espesor: Number(espesor),
      p_ancho: Number(ancho),
      p_largo: Number(largo),
      p_cantidad: Number(cantidad),
    })
    setGuardando(false)
    if (!resultado) return

    const { retal, sumado } = resultado
    setAviso(
      sumado
        ? `Ya existía: sumadas ${cantidad} a ${retal.codigo} (ahora ${retal.cantidad})`
        : `Añadido ${retal.codigo} · ${retal.ancho} × ${retal.largo} mm`
    )
    setAncho('')
    setLargo('')
    setCantidad(1)
    refAncho.current?.focus()
  }

  const campo =
    'w-full bg-slate-950 border border-slate-800 text-sm text-slate-50 rounded-lg px-3 py-2 focus:outline-none focus:border-teal-600'
  const etiqueta = 'block text-xs font-medium text-slate-400 mb-1'

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-xl p-4 mb-8">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
        <div className="col-span-2 sm:col-span-1 lg:col-span-2">
          <label className={etiqueta} htmlFor="retal-material">Material</label>
          <input
            id="retal-material"
            required
            list="retal-materiales"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            className={campo}
          />
          <datalist id="retal-materiales">
            {materiales.map((m) => <option key={m} value={m} />)}
          </datalist>
        </div>

        <div>
          <label className={etiqueta} htmlFor="retal-espesor">Espesor (mm)</label>
          <input
            id="retal-espesor"
            required
            type="number"
            min="0.1"
            step="0.1"
            inputMode="decimal"
            list="retal-espesores"
            value={espesor}
            onChange={(e) => setEspesor(e.target.value)}
            className={campo}
          />
          <datalist id="retal-espesores">
            {espesores.map((v) => <option key={v} value={v} />)}
          </datalist>
        </div>

        <div>
          <label className={etiqueta} htmlFor="retal-ancho">Ancho (mm)</label>
          <input
            id="retal-ancho"
            ref={refAncho}
            required
            type="number"
            min="1"
            inputMode="numeric"
            value={ancho}
            onChange={(e) => setAncho(e.target.value)}
            className={campo}
          />
        </div>

        <div>
          <label className={etiqueta} htmlFor="retal-largo">Largo (mm)</label>
          <input
            id="retal-largo"
            required
            type="number"
            min="1"
            inputMode="numeric"
            value={largo}
            onChange={(e) => setLargo(e.target.value)}
            className={campo}
          />
        </div>

        <div className="flex gap-2 items-end">
          <div className="w-16 shrink-0">
            <label className={etiqueta} htmlFor="retal-cantidad">Uds.</label>
            <input
              id="retal-cantidad"
              required
              type="number"
              min="1"
              inputMode="numeric"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              className={campo}
            />
          </div>
          <button
            type="submit"
            disabled={guardando}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            {guardando ? '...' : 'Añadir'}
          </button>
        </div>
      </div>

      {aviso && (
        <p className="flex items-center gap-1.5 mt-3 text-xs text-teal-300">
          <CheckCircle2 className="w-3.5 h-3.5" /> {aviso}
        </p>
      )}
    </form>
  )
}

export default RetalAltaRapida
