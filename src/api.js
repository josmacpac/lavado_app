export const API_URL = (
  import.meta.env.VITE_API_URL ||
  // En `npm run dev` se usa el proxy de Vite (ver vite.config.js);
  // en build se mantiene la URL absoluta del API principal.
  (import.meta.env.DEV ? '/api/lavado' : 'http://localhost:5000/api/lavado')
).replace(/\/$/, '')

export async function api(path, opciones = {}) {
  let respuesta
  try {
    respuesta = await fetch(`${API_URL}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) },
      ...opciones,
    })
  } catch {
    throw new Error(`No se pudo conectar con la API (${API_URL}). Revisa que esté corriendo.`)
  }
  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    throw new Error(datos?.error || `Error ${respuesta.status} al consumir la API`)
  }
  return datos
}

export const obtenerClientes = () => api('/clientes')

export const crearCliente = (cliente) =>
  api('/clientes', { method: 'POST', body: JSON.stringify(cliente) })

export const actualizarCliente = (id, cliente) =>
  api(`/clientes/${id}`, { method: 'PATCH', body: JSON.stringify(cliente) })

export const obtenerAgenda = () => api('/agenda')

export const crearCita = (cita) =>
  api('/agenda', { method: 'POST', body: JSON.stringify(cita) })

export const actualizarCita = (id, cambios) =>
  api(`/agenda/${id}`, { method: 'PATCH', body: JSON.stringify(cambios) })

export const cambiarEstadoCita = (id, estado) =>
  api(`/agenda/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) })

export const obtenerServiciosDeCita = (idCita) => api(`/servicios?id_cita=${idCita}`)

// Historial: todos los servicios realizados, con filtros opcionales
// { desde, hasta, id_cliente, tipo_vehiculo, tipo_servicio } (fechas YYYY-MM-DD).
export const obtenerServicios = (filtros = {}) => {
  const consulta = new URLSearchParams()
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor) consulta.set(clave, valor)
  }
  const qs = consulta.toString()
  return api(qs ? `/servicios?${qs}` : '/servicios')
}

export const registrarServicio = (servicio) =>
  api('/servicios', { method: 'POST', body: JSON.stringify(servicio) })

// Resumen con rango opcional de fechas (realizado_en entre desde y hasta, inclusive).
export const obtenerResumen = (desde, hasta) =>
  api(desde && hasta ? `/resumen?desde=${desde}&hasta=${hasta}` : '/resumen')
