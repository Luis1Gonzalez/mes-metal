import jsPDF from 'jspdf'
import QRCode from 'qrcode'
import { urlApp } from '../lib/modo'

export const generarChecklistPdf = async (lote) => {
  const urlLanzamiento = urlApp(`/lotes/${lote.id}/lanzar-produccion`)

  // Generamos el QR como imagen (data URL) para insertarla en el PDF
  const qrDataUrl = await QRCode.toDataURL(urlLanzamiento, { width: 300, margin: 1 })

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  doc.setFontSize(18)
  doc.text('CHECKLIST LOTES', 105, 20, { align: 'center' })

  doc.setFontSize(12)
  doc.text(`Lote: ${lote.codigo}`, 20, 35)
  doc.text(`Programador: ${lote.programador_nombre ?? 'Sin asignar'}`, 20, 43)

  // Insertamos la imagen del QR centrada
  doc.addImage(qrDataUrl, 'PNG', 75, 55, 60, 60)

  doc.setFontSize(9)
  doc.text('Escanea este código para lanzar el lote a producción', 105, 122, { align: 'center' })

  // Los sistemas de archivos no permiten "/" en un nombre de archivo
  const nombreArchivo = `${lote.codigo.replace(/\//g, '-')}.pdf`

  doc.save(nombreArchivo)
}