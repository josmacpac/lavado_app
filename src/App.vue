<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  API_URL,
  actualizarCliente,
  cambiarEstadoCita,
  actualizarCita,
  crearCita,
  crearCliente,
  crearTicket,
  eliminarTicket,
  actualizarTicket,
  obtenerAgenda,
  obtenerClientes,
  obtenerComentariosTicket,
  obtenerResumen,
  obtenerServicios,
  obtenerServiciosDeCita,
  obtenerTickets,
  obtenerTicket,
  crearComentarioTicket,
  registrarServicio,
  resolverTicket,
  verificarSesion,
  logout,
} from './api'
import { clearSession, getToken, getUsuario, onUnauthorized } from './auth'
import LoginView from './LoginView.vue'
import UsuariosView from './UsuariosView.vue'

const clientes = ref([])
const agenda = ref([])
const tickets = ref([])
const resumen = ref(null)
const cargando = ref(true)
const cargandoTickets = ref(false)
const mensaje = ref(null)

const guardandoCliente = ref(false)
const guardandoCita = ref(false)
const guardandoServicio = ref(false)
const cargandoServicio = ref(false)
const guardandoTicket = ref(false)

const nuevoCliente = reactive({ nombre: '', domicilio: '', telefono: '' })
const nuevaCita = reactive({ id_cliente: '', fecha: hoyLocal(), hora: '09:00' })
const servicio = reactive({
  tipo_vehiculo: 'auto',
  tipo_servicio: 'sencillo',
  costo: '',
  realizado_en: '',
})
const nuevoTicket = ref({ titulo: '', descripcion: '', tipo: 'mantenimiento', prioridad: 'media', monto: '', fecha_vencimiento: '' })

const citaSeleccionada = ref(null)
const servicioDeCita = ref(null)
const mostrarFormularioServicio = ref(false)

// Modales de cliente, cita y ticket (pendientes)
const mostrarModalCliente = ref(false)
const mostrarModalCita = ref(false)
const mostrarModalTicket = ref(false)
const mostrarModalTicketDetalle = ref(false)
const mostrarModalResolver = ref(false)
const ticketEditando = ref(null)
const ticketSeleccionado = ref(null)
const ticketParaResolver = ref(null)
const comentarioTicketTexto = ref('')
const clienteEditando = ref(null)
const busquedaClientes = ref('')
const busquedaPendientes = ref('')
const soloAbiertos = ref(true)
const citaEditando = ref(null)

const filtroPendientes = ref('todo')
const opcionesFiltroPendientes = [
  { valor: 'todo', texto: 'Todo' },
  { valor: 'semana', texto: 'Esta semana' },
  { valor: 'mes', texto: 'Este mes' },
]

const sesion = ref(getUsuario())
const fase = ref(getToken() ? 'cargando' : 'login')
const esAdmin = computed(() => sesion.value?.rol === 'admin')
let offUnauthorized = null

// --- Vistas: agenda por día e historial de servicios ---
const vista = ref('agenda')
const menuConfiguracion = ref(false)
const diaSeleccionado = ref(hoyLocal())
const anclaStrip = ref(hoyLocal())
const stripRef = ref(null)
const servicios = ref([])
const cargandoServicios = ref(false)
const filtroHistorial = ref('todo')
const opcionesFiltroHistorial = [
  { valor: 'todo', texto: 'Todo' },
  { valor: 'semana', texto: 'Esta semana' },
  { valor: 'mes', texto: 'Este mes' },
]

function completar2(n) {
  return String(n).padStart(2, '0')
}

function aISO(d) {
  return `${d.getFullYear()}-${completar2(d.getMonth() + 1)}-${completar2(d.getDate())}`
}

function hoyLocal() {
  return aISO(new Date())
}

function sumarDias(fecha, dias) {
  const d = new Date(`${fecha}T00:00:00`)
  d.setDate(d.getDate() + dias)
  return aISO(d)
}

// Semana en curso: lunes a domingo.
function lunesDe(fecha) {
  const d = new Date(`${fecha}T00:00:00`)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return aISO(d)
}

function domingoDe(fecha) {
  return sumarDias(lunesDe(fecha), 6)
}

function ahoraLocal() {
  const f = new Date()
  return `${hoyLocal()}T${completar2(f.getHours())}:${completar2(f.getMinutes())}`
}

function formatearFecha(fecha) {
  if (!fecha) return ''
  return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-MX', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatearDiaMes(fecha) {
  if (!fecha) return ''
  return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).replace(/\./g, '')
}

function etiquetaDia(fecha) {
  return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '')
}

function etiquetaMes(fecha) {
  return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')
}

function formatearFechaHora(texto) {
  return texto ? texto.replace('T', ' ').slice(0, 16) : ''
}

function dinero(cantidad) {
  const n = Number(cantidad || 0)
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })
}

const etiquetasEstado = {
  programada: 'Programada',
  en_curso: 'En curso',
  completada: 'Completada',
  cancelada: 'Cancelada',
}

function claseEstado(estado) {
  const base = 'inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 '
  const colores = {
    programada: 'bg-azul-verdoso/10 text-morado-profundo ring-azul-verdoso/40',
    en_curso: 'bg-azul-verdoso/10 text-azul-pizarra ring-azul-verdoso/30',
    completada: 'bg-azul-verdoso/10 text-azul-verdoso ring-azul-verdoso/30',
    cancelada: 'bg-rosa-frambuesa/10 text-rosa-frambuesa ring-rosa-frambuesa/20',
  }
  return base + (colores[estado] || 'bg-azul-verdoso/5 text-morado-profundo/40 ring-azul-verdoso/20')
}

const citasPendientes = computed(() =>
  agenda.value.filter((c) => c.estado === 'programada' || c.estado === 'en_curso').length,
)

const ticketsPendientes = computed(() => tickets.value.filter((t) => t.estado === 'abierto').length)
const mostrarVencidos = ref(false)

// --- Agenda por día ---
const diasStrip = computed(() => {
  const inicio = sumarDias(anclaStrip.value, -21)
  return Array.from({ length: 63 }, (_, i) => sumarDias(inicio, i))
})

const citasDelDia = computed(() =>
  agenda.value
    .filter((c) => c.fecha === diaSeleccionado.value)
    .sort((a, b) => a.hora.localeCompare(b.hora)),
)

const ticketsDelDia = computed(() =>
  tickets.value.filter((t) => t.estado === 'abierto' && t.fecha_vencimiento === diaSeleccionado.value).sort((a, b) => b.id - a.id),
)

const ticketsVencidos = computed(() =>
  tickets.value
    .filter((t) => t.estado === 'abierto' && t.fecha_vencimiento && t.fecha_vencimiento < hoyLocal())
    .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento)),
)

function diasVencido(fechaVencimiento) {
  const hoy = new Date(`${hoyLocal()}T00:00:00`)
  const venc = new Date(`${fechaVencimiento}T00:00:00`)
  const diffMs = hoy - venc
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
}

const ticketsFiltrados = computed(() => {
  const q = busquedaPendientes.value.trim().toLowerCase()
  const lunes = lunesDe(hoyLocal())
  const domingo = domingoDe(hoyLocal())
  const mesActual = hoyLocal().slice(0, 7)

  return tickets.value.filter((t) => {
    if (soloAbiertos.value && t.estado !== 'abierto') return false
    if (q && !t.titulo.toLowerCase().includes(q)) return false
    if (filtroPendientes.value === 'semana') {
      if (!t.fecha_vencimiento) return false
      return t.fecha_vencimiento >= lunes && t.fecha_vencimiento <= domingo
    }
    if (filtroPendientes.value === 'mes') {
      if (!t.fecha_vencimiento) return false
      return t.fecha_vencimiento.startsWith(mesActual)
    }
    return true
  }).sort((a, b) => b.id - a.id)
})

const semanaTexto = computed(
  () => `${formatearDiaMes(lunesDe(diaSeleccionado.value))} – ${formatearDiaMes(domingoDe(diaSeleccionado.value))}`,
)

function citasEnDia(fecha) {
  return agenda.value.filter((c) => c.fecha === fecha).length
}

function pendientesEnDia(fecha) {
  return tickets.value.filter((t) => t.estado === 'abierto' && t.fecha_vencimiento === fecha).length
}

function scrollStripAlDia(comportamiento = 'smooth') {
  const strip = stripRef.value
  if (!strip) return
  const boton = strip.querySelector(`[data-fecha="${diaSeleccionado.value}"]`)
  if (boton) {
    strip.scrollTo({
      left: boton.offsetLeft - (strip.clientWidth - boton.clientWidth) / 2,
      behavior: comportamiento,
    })
  }
}

watch(diaSeleccionado, (dia) => {
  const dias = diasStrip.value
  // Si el día elegido (p. ej. desde el filtro de fecha) quedó fuera del strip, se recentra en él.
  if (dia < dias[0] || dia > dias[dias.length - 1]) anclaStrip.value = dia
  nextTick(() => scrollStripAlDia())
})

function irADia(delta) {
  diaSeleccionado.value = sumarDias(diaSeleccionado.value, delta)
}

function irAHoy() {
  diaSeleccionado.value = hoyLocal()
}

function agendarEsteDia() {
  nuevaCita.fecha = diaSeleccionado.value
  abrirNuevaCita()
}

// --- Historial ---
const totalHistorial = computed(() =>
  servicios.value.reduce((suma, s) => suma + Number(s.costo || 0), 0),
)

const periodoHistorialTexto = computed(() => {
  if (filtroHistorial.value === 'semana') {
    return `Semana: ${formatearDiaMes(lunesDe(hoyLocal()))} – ${formatearDiaMes(domingoDe(hoyLocal()))}`
  }
  if (filtroHistorial.value === 'mes') {
    const f = new Date()
    return f.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })
  }
  return 'Todos los registros'
})

async function cargarServicios() {
  cargandoServicios.value = true
  const filtros = {}
  if (filtroHistorial.value === 'semana') {
    filtros.desde = lunesDe(hoyLocal())
    filtros.hasta = domingoDe(hoyLocal())
  } else if (filtroHistorial.value === 'mes') {
    const f = new Date()
    filtros.desde = aISO(new Date(f.getFullYear(), f.getMonth(), 1))
    filtros.hasta = aISO(new Date(f.getFullYear(), f.getMonth() + 1, 0))
  }
  try {
    servicios.value = await obtenerServicios(filtros)
  } catch (e) {
    mostrarMensaje('error', e.message)
  } finally {
    cargandoServicios.value = false
  }
}

function cambiarFiltroHistorial(valor) {
  filtroHistorial.value = valor
  cargarServicios()
}

function cambiarVista(nuevaVista) {
  if (nuevaVista === 'usuarios' && !esAdmin.value) {
    nuevaVista = 'agenda'
  }
  vista.value = nuevaVista
  if (nuevaVista === 'historial') {
    cargarServicios()
  } else if (nuevaVista === 'agenda') {
    nextTick(() => scrollStripAlDia('auto'))
  } else if (nuevaVista === 'pendientes') {
    cargarTickets()
  }
}

function normalizarTexto(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

const clientesFiltrados = computed(() => {
  const q = normalizarTexto(busquedaClientes.value.trim())
  if (!q) return clientes.value
  return clientes.value.filter((c) =>
    [c.nombre, c.domicilio, c.telefono].some((v) => normalizarTexto(v).includes(q)),
  )
})

function mostrarMensaje(tipo, texto) {
  mensaje.value = { tipo, texto }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function abrirNuevoCliente() {
  clienteEditando.value = null
  nuevoCliente.nombre = ''
  nuevoCliente.domicilio = ''
  nuevoCliente.telefono = ''
  mostrarModalCliente.value = true
}

function abrirEditarCliente(cliente) {
  clienteEditando.value = cliente
  nuevoCliente.nombre = cliente.nombre || ''
  nuevoCliente.domicilio = cliente.domicilio || ''
  nuevoCliente.telefono = cliente.telefono || ''
  mostrarModalCliente.value = true
}

function cerrarModalCliente() {
  mostrarModalCliente.value = false
  clienteEditando.value = null
}

function abrirNuevaCita() {
  citaEditando.value = null
  mostrarModalCita.value = true
}

function cerrarModalCita() {
  mostrarModalCita.value = false
  citaEditando.value = null
}

function abrirEditarCita() {
  if (!citaSeleccionada.value) return
  citaEditando.value = citaSeleccionada.value
  nuevaCita.id_cliente = citaSeleccionada.value.id_cliente
  nuevaCita.fecha = citaSeleccionada.value.fecha
  nuevaCita.hora = citaSeleccionada.value.hora
  cerrarModal()
  mostrarModalCita.value = true
}

function agendarCliente(id) {
  nuevaCita.id_cliente = id
  abrirNuevaCita()
}

async function cargarTodo() {
  cargando.value = true
  // Ingresos de la semana en curso (lunes a domingo).
  const lunes = lunesDe(hoyLocal())
  const [clientesRes, agendaRes, resumenRes, ticketsRes] = await Promise.allSettled([
    obtenerClientes(),
    obtenerAgenda(),
    obtenerResumen(lunes, sumarDias(lunes, 6)),
    obtenerTickets(),
  ])
  if (clientesRes.status === 'fulfilled') {
    clientes.value = clientesRes.value
  }
  if (agendaRes.status === 'fulfilled') {
    agenda.value = agendaRes.value
  }
  if (resumenRes.status === 'fulfilled') {
    resumen.value = resumenRes.value
  }
  if (ticketsRes.status === 'fulfilled') {
    tickets.value = ticketsRes.value
  }
  const fallo = [clientesRes, agendaRes, resumenRes].find((r) => r.status === 'rejected')
  if (fallo) {
    mostrarMensaje('error', fallo.reason.message)
  }
  cargando.value = false
}

async function cargarTickets() {
  cargandoTickets.value = true
  try {
    tickets.value = await obtenerTickets()
  } catch (e) {
    mostrarMensaje('error', e.message)
  } finally {
    cargandoTickets.value = false
  }
}

async function guardarTicket() {
  guardandoTicket.value = true
  try {
    const datos = {
      titulo: nuevoTicket.value.titulo.trim(),
      descripcion: nuevoTicket.value.descripcion.trim() || null,
      tipo: nuevoTicket.value.tipo,
      prioridad: nuevoTicket.value.prioridad,
      monto: Number(nuevoTicket.value.monto || 0),
      fecha_vencimiento: nuevoTicket.value.fecha_vencimiento || null,
    }
    if (ticketEditando.value) {
      await actualizarTicket(ticketEditando.value.id, datos)
      cerrarModalTicket()
      await cargarTickets()
      mostrarMensaje('ok', 'Pendiente actualizado.')
    } else {
      await crearTicket(datos)
      cerrarModalTicket()
      await cargarTickets()
      mostrarMensaje('ok', 'Pendiente creado.')
    }
  } catch (e) {
    mostrarMensaje('error', e.message)
  } finally {
    guardandoTicket.value = false
    ticketEditando.value = null
  }
}

function abrirTicketParaEditar(t) {
  ticketEditando.value = t
  nuevoTicket.value = {
    titulo: t.titulo,
    descripcion: t.descripcion || '',
    tipo: t.tipo,
    prioridad: t.prioridad,
    monto: t.monto || '',
    fecha_vencimiento: t.fecha_vencimiento || '',
  }
  mostrarModalTicket.value = true
}

function editarDesdeDetalle() {
  if (!ticketSeleccionado.value) return
  const t = { ...ticketSeleccionado.value }
  cerrarModalTicketDetalle()
  abrirTicketParaEditar(t)
}

async function verTicket(id) {
  try {
    const t = await obtenerTicket(id)
    nuevoTicket.value = {
      titulo: t.titulo,
      descripcion: t.descripcion || '',
      tipo: t.tipo,
      prioridad: t.prioridad,
      monto: t.monto || '',
      fecha_vencimiento: t.fecha_vencimiento || '',
    }
    mostrarModalTicket.value = true
  } catch (e) {
    mostrarMensaje('error', e.message)
  }
}

async function resolverTicketAPI(id) {
  const ticket = tickets.value.find((t) => t.id === id)
  if (!ticket) {
    mostrarMensaje('error', 'No se encontró el ticket')
    return
  }
  ticketParaResolver.value = ticket
  comentarioTicketTexto.value = ''
  mostrarModalResolver.value = true
}

function abrirTicketParaResolver(t) {
  ticketParaResolver.value = t
  comentarioTicketTexto.value = ''
  mostrarModalResolver.value = true
}

async function confirmarResolverTicket() {
  if (!ticketParaResolver.value) return
  if (!comentarioTicketTexto.value.trim()) {
    mostrarMensaje('error', 'Escribe un comentario para resolver.')
    return
  }
  try {
    await resolverTicket(ticketParaResolver.value.id)
    await crearComentarioTicket(ticketParaResolver.value.id, comentarioTicketTexto.value.trim())
    comentarioTicketTexto.value = ''
    ticketParaResolver.value = null
    mostrarModalResolver.value = false
    await cargarTickets()
    if (ticketSeleccionado.value && ticketSeleccionado.value.id === ticketParaResolver?.id) {
      ticketSeleccionado.value.estado = 'resuelto'
    }
  } catch (e) {
    mostrarMensaje('error', e.message)
  }
}

async function borrarTicket(id) {
  if (!window.confirm('¿Eliminar este pendiente?')) return
  try {
    await eliminarTicket(id)
    await cargarTickets()
    if (ticketSeleccionado.value && ticketSeleccionado.value.id === id) {
      cerrarModalTicketDetalle()
    }
  } catch (e) {
    mostrarMensaje('error', e.message)
  }
}

function resolverDesdeDetalle() {
  if (!ticketSeleccionado.value) {
    mostrarMensaje('error', 'No se encontró el ticket')
    return
  }
  ticketParaResolver.value = ticketSeleccionado.value
  comentarioTicketTexto.value = ''
  mostrarModalResolver.value = true
  cerrarModalTicketDetalle()
}

function abrirNuevoTicket() {
  ticketEditando.value = null
  nuevoTicket.value = { titulo: '', descripcion: '', tipo: 'mantenimiento', prioridad: 'media', monto: '', fecha_vencimiento: '' }
  mostrarModalTicket.value = true
}

function cerrarModalTicket() {
  mostrarModalTicket.value = false
  ticketEditando.value = null
  nuevoTicket.value = { titulo: '', descripcion: '', tipo: 'mantenimiento', prioridad: 'media', monto: '', fecha_vencimiento: '' }
}

function abrirTicketDetalle(t) {
  ticketSeleccionado.value = { ...t, comentarios: [] }
  obtenerComentariosTicket(t.id).then((cs) => {
    if (ticketSeleccionado.value) ticketSeleccionado.value.comentarios = cs || []
  }).catch(() => {})
  mostrarModalTicketDetalle.value = true
}

function cerrarModalTicketDetalle() {
  mostrarModalTicketDetalle.value = false
  ticketSeleccionado.value = null
}

async function agregarComentarioTicketDetalle() {
  if (!ticketSeleccionado.value) return
  if (!comentarioTicketTexto.value.trim()) return
  try {
    await crearComentarioTicket(ticketSeleccionado.value.id, comentarioTicketTexto.value.trim())
    comentarioTicketTexto.value = ''
    await cargarTickets()
    if (ticketSeleccionado.value) {
      ticketSeleccionado.value = { ...ticketSeleccionado.value, comentarios: [...(ticketSeleccionado.value.comentarios || []), { texto: comentarioTicketTexto.value.trim(), creado_en: new Date().toISOString() }] }
    }
  } catch (e) {
    mostrarMensaje('error', e.message)
  }
}

async function guardarCliente() {
  guardandoCliente.value = true
  const datos = {
    nombre: nuevoCliente.nombre.trim(),
    domicilio: nuevoCliente.domicilio.trim() || null,
    telefono: nuevoCliente.telefono.trim() || null,
  }
  try {
    if (clienteEditando.value) {
      const actualizado = await actualizarCliente(clienteEditando.value.id, datos)
      clientes.value = await obtenerClientes()
      cerrarModalCliente()
      mostrarMensaje('ok', `Cliente "${actualizado.nombre}" actualizado.`)
    } else {
      const creado = await crearCliente(datos)
      clientes.value = await obtenerClientes()
      nuevaCita.id_cliente = creado.id
      cerrarModalCliente()
      mostrarMensaje('ok', `Cliente "${creado.nombre}" agregado. Ya puedes agendar su cita.`)
    }
  } catch (e) {
    mostrarMensaje('error', e.message)
  } finally {
    guardandoCliente.value = false
  }
}

async function confirmarCita() {
  guardandoCita.value = true
  try {
    const datos = {
      id_cliente: Number(nuevaCita.id_cliente),
      fecha: nuevaCita.fecha,
      hora: nuevaCita.hora,
    }
    if (citaEditando.value) {
      await actualizarCita(citaEditando.value.id, datos)
      diaSeleccionado.value = nuevaCita.fecha
      agenda.value = await obtenerAgenda()
      cerrarModalCita()
      vista.value = 'agenda'
      mostrarMensaje('ok', 'Cita actualizada.')
    } else {
      await crearCita(datos)
      diaSeleccionado.value = nuevaCita.fecha
      agenda.value = await obtenerAgenda()
      cerrarModalCita()
      vista.value = 'agenda'
      mostrarMensaje('ok', 'Cita agregada a la agenda.')
    }
  } catch (e) {
    mostrarMensaje('error', e.message)
  } finally {
    guardandoCita.value = false
  }
}

async function abrirCita(cita) {
  citaSeleccionada.value = { ...cita }
  servicioDeCita.value = null
  mostrarFormularioServicio.value = false
  servicio.tipo_vehiculo = 'auto'
  servicio.tipo_servicio = 'sencillo'
  servicio.costo = ''
  servicio.realizado_en = ahoraLocal()
  cargandoServicio.value = true
  try {
    const serviciosDeCita = await obtenerServiciosDeCita(cita.id)
    servicioDeCita.value = serviciosDeCita[0] || null
  } catch {
    servicioDeCita.value = null
  } finally {
    cargandoServicio.value = false
  }
}

function cerrarModal() {
  citaSeleccionada.value = null
  servicioDeCita.value = null
  mostrarFormularioServicio.value = false
}

async function confirmarServicio() {
  if (!citaSeleccionada.value) return
  guardandoServicio.value = true
  try {
    const cuerpo = {
      id_cita: citaSeleccionada.value.id,
      tipo_vehiculo: servicio.tipo_vehiculo,
      tipo_servicio: servicio.tipo_servicio,
      costo: Number(servicio.costo),
    }
    if (servicio.realizado_en) {
      cuerpo.realizado_en = servicio.realizado_en
    }
    await registrarServicio(cuerpo)
    cerrarModal()
    mostrarMensaje('ok', 'Servicio registrado. La cita quedó marcada como completada.')
    await cargarTodo()
  } catch (e) {
    mostrarMensaje('error', e.message)
  } finally {
    guardandoServicio.value = false
  }
}

async function cancelarCita() {
  if (!citaSeleccionada.value) return
  const cita = citaSeleccionada.value
  if (!window.confirm(`¿Cancelar la cita de ${cita.cliente_nombre} (${cita.fecha} ${cita.hora})?`)) {
    return
  }
  try {
    await cambiarEstadoCita(cita.id, 'cancelada')
    cerrarModal()
    mostrarMensaje('ok', 'Cita cancelada.')
    await cargarTodo()
  } catch (e) {
    mostrarMensaje('error', e.message)
  }
}

function alPulsarTecla(evento) {
  if (evento.key === 'Escape') {
    cerrarModal()
    cerrarModalCliente()
    cerrarModalCita()
  }
}

async function boot() {
  if (!getToken()) {
    fase.value = 'login'
    return
  }
  fase.value = 'cargando'
  try {
    const data = await verificarSesion()
    sesion.value = data.usuario
    fase.value = 'app'
    await cargarTodo()
    nextTick(() => scrollStripAlDia('auto'))
  } catch {
    clearSession()
    sesion.value = null
    fase.value = 'login'
  }
}

async function onLogin(usuario) {
  sesion.value = usuario
  fase.value = 'app'
  await cargarTodo()
  nextTick(() => scrollStripAlDia('auto'))
}

async function cerrarSesion() {
  try {
    await logout()
  } catch {
    // Si el token ya no es válido, igual limpiamos localmente.
  }
  clearSession()
  sesion.value = null
  fase.value = 'login'
  vista.value = 'agenda'
}

onMounted(() => {
  window.addEventListener('keydown', alPulsarTecla)
  offUnauthorized = onUnauthorized(() => {
    sesion.value = null
    fase.value = 'login'
    vista.value = 'agenda'
  })
  boot()
})

onUnmounted(() => {
  window.removeEventListener('keydown', alPulsarTecla)
  offUnauthorized?.()
})
</script>

<template>
  <div v-if="fase === 'login'">
    <LoginView @login="onLogin" />
  </div>
  <div v-else-if="fase === 'cargando'" class="grid min-h-screen place-items-center bg-azul-verdoso/10">
    <p class="text-sm font-semibold text-morado-profundo/60">Verificando sesión…</p>
  </div>
  <div v-else class="min-h-screen bg-morado-profundo/5 text-morado-profundo">
    <header class="bg-white  ] text-white sm:sticky sm:top-0 sm:z-40 sm:shadow-sm">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 pt-2 pb-2 sm:py-3.5 flex-wrap">
        <!-- Cards centro: Pendientes e Ingresos lado a lado -->
        <div class="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
          <div class="min-w-0 rounded-[var(--radius-md)]  bg-rosa-malva px-3 py-2 text-center sm:min-w-[6rem] sm:px-4">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-white">Pendientes</p>
            <div class="flex items-baseline justify-center gap-2">
              <p class="text-lg font-bold leading-tight sm:text-xl text-white">{{ citasPendientes }}</p>
              <p class="text-lg font-bold leading-tight sm:text-xl text-rosa-frambuesa">{{ ticketsPendientes }}</p>
            </div>
          </div>
          <div class="min-w-0 rounded-[var(--radius-md)]  bg-rosa-malva px-3 py-2 text-center sm:min-w-[6rem] sm:px-4" title="Ingresos de la semana en curso (lunes a domingo)">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-white">Ingresos semana</p>
            <p class="truncate text-lg font-bold leading-tight sm:text-xl text-rosa-frambuesa">{{ resumen ? dinero(resumen.ingresos) : '—' }}</p>
          </div>
        </div>
        <!-- Icono configuración derecha -->
        <div class="relative flex items-center shrink-0">
          <button
            type="button"
            class="p-2 text-rosa-malva hover:bg-rosa-malva/10 rounded-lg transition"
            @click="menuConfiguracion = !menuConfiguracion"
            aria-label="Configuración"
            :aria-expanded="menuConfiguracion"
          >
            <svg class="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51-1z"></path></svg>
          </button>
          <div
            v-if="menuConfiguracion"
            class="absolute right-0 mt-2 w-48 rounded-xl  bg-white shadow-lg py-2 z-50"
          >
            <button
              type="button"
              class="w-full flex items-center gap-2 px-3 py-2 text-sm text-rosa-malva hover:bg-rosa-malva/10 hover:text-azul-pizarra transition"
              @click="cambiarVista('usuarios'); menuConfiguracion = false"
            >
              <svg class="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span>Usuarios</span>
            </button>
            <button
              type="button"
              class="w-full flex items-center gap-2 px-3 py-2 text-sm text-morado-profundo hover:bg-azul-verdoso/10 hover:text-azul-pizarra transition"
              @click="cerrarSesion(); menuConfiguracion = false"
            >
              <svg class="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" x2="9" y1="12" y2="12"></line></svg>
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl space-y-3 px-3 py-3.5 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:space-y-5 sm:px-4 sm:py-5 sm:pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      <div
        v-if="mensaje"
        class="flex items-start justify-between gap-2 rounded-[var(--radius-lg)] px-4 py-2.5 shadow-sm ring-1"
        :class="mensaje.tipo === 'ok' ? 'bg-azul-verdoso/10 text-azul-verdoso ring-azul-verdoso/20' : 'bg-rosa-frambuesa/10 text-rosa-frambuesa ring-rosa-frambuesa/20'"
      >
        <p class="pt-1 text-sm font-semibold">{{ mensaje.texto }}</p>
        <button type="button" class="icon-btn -mr-2 bg-transparent" @click="mensaje = null" aria-label="Cerrar mensaje">×</button>
      </div>

      <!-- Menú de vistas (escritorio): pestañas; en móvil va abajo, fijo -->
      <div class="hidden sm:block">
        <div class="inline-flex rounded-full bg-white p-1 ring-1 ring-azul-verdoso/40" role="tablist" aria-label="Vistas">
          <button
            type="button"
            role="tab"
            :aria-selected="vista === 'agenda'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'agenda' ? 'bg-azul-verdoso text-white font-bold' : 'text-morado-profundo hover:text-azul-pizarra'"
            @click="cambiarVista('agenda')"
          >Agenda</button>
          <button
            type="button"
            role="tab"
            :aria-selected="vista === 'clientes'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'clientes' ? 'bg-azul-verdoso text-white font-bold' : 'text-morado-profundo hover:text-azul-pizarra'"
            @click="cambiarVista('clientes')"
          >Clientes</button>
<button
            type="button"
            role="tab"
            :aria-selected="vista === 'historial'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'historial' ? 'bg-azul-verdoso text-white font-bold' : 'text-morado-profundo hover:text-azul-pizarra'"
            @click="cambiarVista('historial')"
          >Historial</button>
          <button
            type="button"
            role="tab"
            :aria-selected="vista === 'pendientes'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'pendientes' ? 'bg-azul-verdoso text-white font-bold' : 'text-morado-profundo hover:text-azul-pizarra'"
            @click="cambiarVista('pendientes')"
          >Pendientes</button>
        </div>
      </div>

      <template v-if="vista === 'agenda'">
        <section id="seccion-agenda" class="card scroll-mt-4 overflow-hidden p-0 sm:scroll-mt-24">
          <div class="flex items-center justify-between gap-3   px-4 py-3 sm:px-5">
            <h2 class="flex items-center gap-2 text-lg font-bold text-morado-profundo">
              <span class="size-2.5 shrink-0 rounded-full bg-azul-verdoso" aria-hidden="true"></span>Agenda
            </h2>
            <button type="button" class="btn-acento  bg-azul-verdoso text-white min-h-[var(--control-h)] px-3.5 text-sm" :disabled="cargando" @click="cargarTodo">
              {{ cargando ? 'Cargando…' : 'Actualizar' }}
            </button>
          </div>

          <!-- Selector de día: filtro por fecha + días deslizable -->
          <div class="px-4 pt-3 sm:px-5">
            <div class="flex items-end justify-between gap-3">
              <div class="min-w-0">
                <p class="text-sm font-semibold text-azul-pizarra">Día</p>
                <p class="truncate text-xs text-morado-profundo">Semana: {{ semanaTexto }}</p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  class="btn-acento  bg-azul-verdoso text-white border border-azul-verdoso min-h-[var(--control-h)] px-3.5 text-sm"
                  :disabled="diaSeleccionado === hoyLocal()"
                  @click="irAHoy"
                >Hoy</button>
                <div>
                  <label class="sr-only" for="filtro-fecha">Seleccionar fecha</label>
                  <input id="filtro-fecha" v-model="diaSeleccionado" type="date" class="input min-h-[var(--control-h)] w-auto px-2.5" />
                </div>
              </div>
            </div>

            <div class="mt-2.5 flex items-center gap-1.5">
              <div ref="stripRef" class="no-scrollbar relative flex flex-1 gap-2 overflow-x-auto py-0.5 px-2 sm:px-0">
                <button
                  v-for="fecha in diasStrip"
                  :key="fecha"
                  type="button"
                  :data-fecha="fecha"
                  :aria-label="formatearFecha(fecha)"
                  :aria-pressed="fecha === diaSeleccionado"
                  class="flex w-[4rem] shrink-0 flex-col items-center rounded-[var(--radius-lg)]  px-1 py-2 transition active:scale-95"
                  :class="fecha === diaSeleccionado
                    ? ' bg-rosa-malva text-white shadow-card'
                    : fecha === hoyLocal()
                      ? ' bg-white text-morado-profundo ring-2 ring-azul-pizarra/30 hover:'
                      : ' bg-white text-morado-profundo ring-1 ring-azul-verdoso/30 hover:'"
                  @click="diaSeleccionado = fecha"
                >
                  <span class="text-[11px] font-bold uppercase tracking-wide opacity-80">{{ etiquetaDia(fecha) }}</span>
                  <span class="text-lg font-bold leading-tight">{{ Number(fecha.slice(8)) }}</span>
                  <span class="text-[11px] font-medium opacity-75">{{ etiquetaMes(fecha) }}</span>
                  <span
                    v-if="citasEnDia(fecha) || pendientesEnDia(fecha)"
                    class="mt-1 rounded-full px-1.5 text-[10px] font-bold leading-4 inline-flex items-center gap-1"
                    :class="fecha === diaSeleccionado ? 'bg-white text-azul-pizarra' : 'bg-azul-verdoso/40 text-azul-pizarra'"
                  >
                    {{ citasEnDia(fecha) }}
                    <span v-if="pendientesEnDia(fecha)" class="ml-1 text-rosa-frambuesa">{{ pendientesEnDia(fecha) }}</span>
                  </span>
                </button>
              </div>
            </div>
            <p class="mt-1.5 text-center text-[11px] text-morado-profundo/40 sm:hidden">Desliza para ver otros días</p>
          </div>

          
<!-- Pendientes (tickets abiertos) arriba de la agenda -->
<!-- Pendientes vencidos (acordeón, siempre visible si hay tareas atrasadas) -->
<section v-if="ticketsVencidos.length" class="mt-3 overflow-hidden">
  <div
    class="  px-4 py-3 sm:px-5 cursor-pointer flex items-center justify-between transition hover:bg-azul-verdoso/50 rounded-[var(--radius-md)]"
    @click="mostrarVencidos = !mostrarVencidos"
    role="button"
    tabindex="0"
    @keydown.enter="mostrarVencidos = !mostrarVencidos"
    @keydown.space.prevent="mostrarVencidos = !mostrarVencidos"
  >
    <div class="flex items-center gap-2">
      <span class="size-2 shrink-0 rounded-full bg-azul-verdoso" aria-hidden="true"></span>
      <span class="font-bold text-azul-pizarra">Pendientes vencidos</span>
      <span class="text-xs font-bold text-rosa-frambuesa">{{ ticketsVencidos.length }}</span>
    </div>
    <svg
      class="size-4 shrink-0 transition-transform duration-200"
      :class="mostrarVencidos ? 'rotate-180' : ''"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      stroke-width="2"
    >
      <path d="M19 9l-7 7-7-7" />
    </svg>
  </div>
  <transition name="accordion" mode="out-in">
    <div
      v-if="mostrarVencidos"
      key="accordion-vencidos"
      class="px-4 py-3 sm:px-5"
    >
      <ul class="divide-y divide-azul-verdoso/20">
        <li v-for="t in ticketsVencidos" :key="t.id" class="px-3 py-2 sm:px-3 sm:py-2">
          <button
            type="button"
            class="flex w-full items-center justify-between gap-2 bg-azul-verdoso/40 rounded-[var(--radius-md)] p-2 sm:p-2 transition hover:bg-azul-verdoso/60"
            @click="abrirTicketDetalle(t)"
          >
            <div class="min-w-0 flex-1">
              <p class="font-bold text-morado-profundo">{{ t.titulo }}</p>
              <p class="truncate text-sm text-azul-pizarra">{{ t.descripcion || 'Sin descripción' }}</p>
              <p class="mt-1 text-xs font-bold text-rosa-frambuesa">
                Vencido hace {{ diasVencido(t.fecha_vencimiento) }} día{{ diasVencido(t.fecha_vencimiento) > 1 ? 's' : '' }}
              </p>
              <p class="mt-0.5 text-xs text-morado-profundo/60">Vencimiento: {{ t.fecha_vencimiento }}</p>
            </div>
            <span
              class="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1"
              :class="
                t.prioridad === 'alta'
                  ? 'bg-azul-verdoso/20 text-rosa-frambuesa ring-rosa-frambuesa/40'
                  : t.prioridad === 'media'
                    ? 'bg-azul-verdoso/20 text-azul-pizarra ring-azul-pizarra/40'
                    : 'bg-azul-verdoso/20 text-azul-pizarra ring-azul-verdoso/40'"
            >
              {{ t.prioridad }}
            </span>
          </button>
        </li>
      </ul>
    </div>
  </transition>
</section>

<!-- Pendientes del día -->
<section v-if="ticketsDelDia.length" class="mt-3 overflow-hidden">
  <div class="  bg-azul-verdoso/30 px-3 py-2">
    <h3 class="flex items-center gap-2 text-sm font-bold text-azul-pizarra">
      <span class="size-2 shrink-0 rounded-full bg-azul-verdoso"></span>
      Pendientes
      <span class="text-xs font-medium text-morado-profundo/60">
        ({{ ticketsDelDia.length }})
      </span>
    </h3>
  </div>

  <ul class="divide-y divide-azul-verdoso/30">
    <li v-for="t in ticketsDelDia" :key="t.id">
      <button
        type="button"
        class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-azul-verdoso/40"
        @click="abrirTicketDetalle(t)"
      >
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold leading-tight text-morado-profundo">
            {{ t.titulo }}
          </p>
          <p class="mt-1 truncate text-xs text-azul-pizarra">
            {{ t.descripcion || 'Sin descripción' }}
          </p>
        </div>

        <span
          class="shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ring-1"
          :class="t.prioridad === 'alta'
            ? 'bg-azul-verdoso/15 text-rosa-frambuesa ring-rosa-frambuesa/40'
            : t.prioridad === 'media'
              ? 'bg-azul-verdoso/10 text-azul-pizarra ring-azul-pizarra/30'
              : 'bg-azul-verdoso/20 text-azul-pizarra ring-azul-verdoso/40'"
        >
          {{ t.prioridad }}
        </span>
      </button>
    </li>
  </ul>
</section>


          <p v-if="cargando" class="px-5 py-6 text-center text-sm text-morado-profundo/60">Cargando citas…</p>
          <div v-else-if="!citasDelDia.length && !ticketsDelDia.length" class="px-5 py-6 text-center">
            <p class="text-sm text-azul-pizarra">Sin citas ni pendientes este día.</p>
          </div>
          <div v-else>
            <div class="mt-3   bg-azul-verdoso/50 px-4 py-2 sm:px-5">
              <p class="font-semibold text-azul-pizarra">
                Citas del {{ formatearFecha(diaSeleccionado) }}
                <span class="font-medium text-morado-profundo">({{ citasDelDia.length }})</span>
              </p>
            </div>
            <ul class="space-y-2 bg-azul-verdoso/10-light/60 p-2.5 sm:space-y-2.5 sm:p-3.5">
              <li v-for="cita in citasDelDia" :key="cita.id">
                <button
                  type="button"
                  class="flex w-full gap-3 rounded-[var(--radius-lg)]   bg-white p-3 text-left shadow-sm transition active:scale-[0.99] hover:-dark/40 sm:p-3.5"
                  @click="abrirCita(cita)"
                >
                  <div class="w-16 shrink-0 self-start rounded-[var(--radius-md)]   bg-white px-2 py-2 text-center ring-1 ring-azul-pizarra/20">
                    <p class="text-base font-bold leading-none text-morado-profundo">{{ cita.hora }}</p>
                    <p class="mt-1.5 text-[11px] font-medium leading-tight text-azul-pizarra">{{ etiquetaDia(cita.fecha) }} {{ Number(cita.fecha.slice(8)) }}</p>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-start justify-between gap-2">
                      <p class="min-w-0 font-bold text-morado-profundo">{{ cita.cliente_nombre }}</p>
                      <span :class="claseEstado(cita.estado)">{{ etiquetasEstado[cita.estado] || cita.estado }}</span>
                    </div>
                    <p class="mt-1 truncate text-sm text-morado-profundo/60">{{ cita.cliente_telefono || 'Sin teléfono' }}</p>
                    <p class="mt-0.5 text-xs font-semibold text-azul-pizarra">Toca para ver detalles</p>
                  </div>
                </button>
              </li>
            </ul>
          </div>
        </section>

        <section class="card">
          <div class="grid gap-2.5 sm:grid-cols-2">
            <button type="button" class="w-full min-h-[var(--control-h)] rounded-[var(--radius-md)] bg-rosa-malva px-4 text-base font-bold text-white transition active:scale-[0.99] hover:bg-rosa-frambuesa" @click="abrirNuevoCliente">+ Agregar cliente</button>
            <button type="button" class="w-full min-h-[var(--control-h)] rounded-[var(--radius-md)] bg-rosa-malva px-4 text-base font-bold text-white transition active:scale-[0.99] hover:bg-rosa-frambuesa" @click="abrirNuevaCita">+ Agregar cita</button>
            <button type="button" class="w-full min-h-[var(--control-h)] rounded-[var(--radius-md)] bg-rosa-malva px-4 text-base font-bold text-white transition active:scale-[0.99] hover:bg-rosa-frambuesa" @click="abrirNuevoTicket">+ Nuevo pendiente</button>
          </div>
          <p class="mt-2.5 text-center text-xs text-morado-profundo/60">Agrega un cliente, agenda su cita y al tocarla registra el servicio.</p>
        </section>
      </template>

      <template v-else-if="vista === 'clientes'">
        <section class="card p-0 overflow-hidden">
          <div class="flex items-center justify-between gap-3   px-4 py-3 sm:px-5">
            <h2 class="flex items-center gap-2 text-lg font-bold text-morado-profundo">
              <span class="size-2.5 shrink-0 rounded-full bg-azul-pizarra" aria-hidden="true"></span>Clientes ({{ clientes.length }})
            </h2>
            <button type="button" class="btn-acento bg-azul-verdoso min-h-[var(--control-h)] px-4 text-sm" @click="abrirNuevoCliente">+ Agregar</button>
          </div>

          <div class="px-4 pt-3 sm:px-5">
            <label class="sr-only" for="buscar-cliente">Buscar cliente</label>
            <input
              id="buscar-cliente"
              v-model="busquedaClientes"
              type="search"
              class="input min-h-[var(--control-h)]"
              placeholder="Buscar por nombre, domicilio o teléfono…"
              autocomplete="off"
            />
          </div>

          <p v-if="cargando" class="px-5 py-6 text-center text-sm text-morado-profundo/60">Cargando clientes…</p>
          <div v-else-if="!clientes.length" class="px-5 py-6 text-center">
            <p class="text-sm text-morado-profundo/60">Todavía no hay clientes.</p>
            <button type="button" class="btn-primary mt-3" @click="abrirNuevoCliente">Agregar el primero</button>
          </div>
          <div v-else-if="!clientesFiltrados.length" class="px-5 py-6 text-center">
            <p class="text-sm text-morado-profundo/60">Sin resultados para “{{ busquedaClientes }}”.</p>
            <button type="button" class="btn-secondary mt-3" @click="busquedaClientes = ''">Limpiar búsqueda</button>
          </div>
          <ul v-else class="divide-y divide-azul-verdoso/20 px-4 pb-2 sm:px-5">
            <li v-for="cliente in clientesFiltrados" :key="cliente.id" class="flex items-center justify-between gap-3 py-3">
              <div class="min-w-0 flex-1">
                <p class="font-bold text-morado-profundo">{{ cliente.nombre }}</p>
                <p class="truncate text-sm text-morado-profundo/60">{{ cliente.domicilio || 'Sin domicilio' }}</p>
                <a
                  v-if="cliente.telefono"
                  :href="`tel:${cliente.telefono}`"
                  class="inline-flex min-h-8 items-center text-sm font-semibold text-azul-pizarra"
                >{{ cliente.telefono }}</a>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  class="btn-acento bg-white text-azul-verdoso border border-azul-verdoso min-h-[var(--control-h)] px-3.5 text-sm"
                  :aria-label="`Editar contacto de ${cliente.nombre}`"
                  @click="abrirEditarCliente(cliente)"
                >Editar</button>
                <button type="button" class="btn-acento bg-rosa-malva" @click="agendarCliente(cliente.id)">Agendar</button>
              </div>
            </li>
          </ul>
        </section>
      </template>

      <template v-else-if="vista === 'historial'">
        <section class="card p-0 overflow-hidden">
          <div class="flex items-center justify-between gap-3   px-4 py-3 sm:px-5">
            <h2 class="flex items-center gap-2 text-lg font-bold text-morado-profundo">
              <span class="size-2.5 shrink-0 rounded-full bg-azul-verdoso" aria-hidden="true"></span>Historial de servicios
            </h2>
            <button type="button" class="btn-acento bg-azul-verdoso text-white min-h-[var(--control-h)] px-3.5 text-sm" :disabled="cargandoServicios" @click="cargarServicios">
              {{ cargandoServicios ? 'Cargando…' : 'Actualizar' }}
            </button>
          </div>
          <div class="px-4 pt-3 sm:px-5">
            <div class="flex flex-wrap gap-2" role="group" aria-label="Periodo del historial">
              <button
                v-for="opcion in opcionesFiltroHistorial"
                :key="opcion.valor"
                type="button"
                class="min-h-[var(--control-h)] rounded-full px-4 text-sm font-bold transition active:scale-95"
                :class="filtroHistorial === opcion.valor
                  ? 'bg-azul-verdoso text-white'
                  : 'bg-white text-morado-profundo ring-2 ring-azul-verdoso/60 hover:ring-azul-verdoso/50'"
                :aria-pressed="filtroHistorial === opcion.valor"
                @click="cambiarFiltroHistorial(opcion.valor)"
              >{{ opcion.texto }}</button>
            </div>

            <div class="mt-3 grid grid-cols-2 gap-2">
              <div class="rounded-[var(--radius-lg)] bg-azul-verdoso/10 p-3 text-center ring-1 ring-azul-verdoso/20">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-azul-pizarra/70">Servicios</p>
                <p class="text-xl font-bold leading-tight text-morado-profundo">{{ servicios.length }}</p>
              </div>
              <div class="rounded-[var(--radius-lg)] bg-azul-verdoso/10 p-3 text-center ring-1 ring-azul-verdoso/20">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-azul-verdoso/80">Total pagado</p>
                <p class="truncate text-xl font-bold leading-tight text-azul-verdoso">{{ dinero(totalHistorial) }}</p>
              </div>
            </div>
            <p class="mt-2 text-center text-xs font-medium capitalize text-morado-profundo/60">{{ periodoHistorialTexto }}</p>
          </div>

          <p v-if="cargandoServicios" class="px-5 py-6 text-center text-sm text-morado-profundo/60">Cargando servicios…</p>
          <div v-else-if="!servicios.length" class="px-5 py-6 text-center">
            <p class="text-sm text-morado-profundo/60">Sin servicios realizados en este periodo.</p>
            <button
              v-if="filtroHistorial !== 'todo'"
              type="button"
              class="btn-primary mt-3"
              @click="cambiarFiltroHistorial('todo')"
            >Ver todo el historial</button>
          </div>
          <ul v-else class="space-y-2 bg-azul-verdoso/10-light/60 p-2.5 sm:space-y-2.5 sm:p-3">
            <li v-for="s in servicios" :key="s.id">
              <article class="flex items-center gap-3 rounded-[var(--radius-lg)]   bg-white p-3 shadow-sm sm:p-2.5">
                <div class="w-16 shrink-0 self-start rounded-[var(--radius-md)]   bg-white px-2 py-2 text-center ring-1 ring-azul-pizarra/20">
                  <p class="text-base font-bold leading-none text-azul-pizarra">{{ Number(s.realizado_en.slice(8, 10)) }}</p>
                  <p class="mt-1 text-[11px] font-medium leading-tight text-morado-profundo/60">
                    {{ etiquetaDia(s.realizado_en.slice(0, 10)) }} {{ etiquetaMes(s.realizado_en.slice(0, 10)) }}
                  </p>
                  <p class="text-[11px] font-medium text-morado-profundo/60">{{ s.realizado_en.slice(11, 16) }}</p>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="truncate font-bold text-morado-profundo">{{ s.cliente_nombre }}</p>
                  <p class="mt-0.5 truncate text-sm capitalize text-morado-profundo/60">{{ s.tipo_servicio }} · {{ s.tipo_vehiculo }}</p>
                </div>
                <div class="shrink-0 text-right">
                  <p class="text-lg font-bold leading-tight text-azul-pizarra">{{ dinero(s.costo) }}</p>
                  <p class="text-[10px] font-bold uppercase tracking-wide text-azul-verdoso">Pagado</p>
                </div>
              </article>
            </li>
          </ul>
        </section>
      </template>

      <template v-else-if="vista === 'usuarios' && esAdmin">
        <UsuariosView />
      </template>

      <template v-else-if="vista === 'pendientes'">
        <section class="p-0 overflow-hidden">
          <!-- Header: botón Agregar y filtros -->
          <div class="  px-4 py-3 sm:px-5">
            <button
              type="button"
              class="flex items-center justify-center w-full sm:w-auto min-h-[var(--control-h)] rounded-[var(--radius-md)] bg-azul-verdoso px-4 text-sm font-bold text-white transition active:scale-[0.99] hover:bg-azul-verdoso/90"
              @click="abrirNuevoTicket"
            >
              + Agregar
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5">
            <div class="inline-flex rounded-full   overflow-hidden">
              <button
                v-for="opcion in opcionesFiltroPendientes"
                :key="opcion.valor"
                type="button"
                class="min-h-[calc(var(--control-h)-0.25rem)] px-3 text-xs font-bold transition active:scale-95"
                :class="filtroPendientes === opcion.valor
                  ? 'bg-azul-verdoso text-white'
                  : 'bg-white text-azul-pizarra'"
                :aria-pressed="filtroPendientes === opcion.valor"
                @click="filtroPendientes = opcion.valor"
              >{{ opcion.texto }}</button>
            </div>
            <div class="flex items-center gap-1 text-sm">
              <label class="text-azul-pizarra font-semibold text-xs uppercase cursor-pointer flex items-center gap-1">
                <input
                  type="checkbox"
                  v-model="soloAbiertos"
                  class="rounded  text-azul-pizarra focus:ring-azul-pizarra"
                />
                <span>Solo abiertos</span>
              </label>
            </div>
            <div class="relative min-w-40 flex-1">
              <input
                v-model="busquedaPendientes"
                type="search"
                class="input min-h-[calc(var(--control-h)-0.25rem)] w-full px-3 text-sm   rounded-[var(--radius-md)] focus:] focus:outline-none"
                placeholder="Buscar pendiente…"
              />
            </div>
          </div>

          <!-- Lista de pendientes -->
          <div class="space-y-2">
            <p v-if="cargandoTickets" class="text-center text-sm text-morado-profundo/60 py-6">Cargando pendientes…</p>
            <div v-else-if="!ticketsFiltrados.length" class="px-5 py-6 text-center">
              <p class="text-sm text-azul-pizarra">No hay pendientes.</p>
            </div>

            <!-- Móvil: lista tipo Historial -->
            <div v-else class="px-3 py-2 sm:px-3 sm:py-2">
                <div v-for="t in ticketsFiltrados" :key="t.id" class="flex items-center gap-2 rounded-xl   bg-white p-2 sm:hidden mb-2 sm:mb-3 mx-1 sm:mx-2" @click="abrirTicketDetalle(t)">
                <div class="flex-shrink-0 flex flex-col items-center justify-center rounded-lg bg-azul-verdoso/50 px-1 py-1 text-azul-pizarra">
                  <span class="text-xs font-bold">{{ t.fecha_vencimiento ? Number(t.fecha_vencimiento.slice(8)) : '—' }}</span>
                  <span class="text-[10px] uppercase">{{ t.fecha_vencimiento ? etiquetaDia(t.fecha_vencimiento) + ' ' + etiquetaMes(t.fecha_vencimiento) : '—' }}</span>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="font-bold text-morado-profundo">{{ t.titulo }}</p>
                  <p class="truncate text-sm text-azul-pizarra">{{ t.descripcion || 'Sin descripción' }}</p>
                </div>
                <div class="flex items-end gap-2">
                  <p class="text-right font-bold text-morado-profundo">
                    {{ t.monto > 0 ? `$${t.monto.toLocaleString('es-MX')}` : '—' }}
                  </p>
                  <span
                    class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1"
                    :class="t.estado === 'resuelto' ? 'bg-azul-verdoso/20 text-azul-verdoso ring-azul-verdoso/40' : 'bg-rosa-frambuesa/20 text-rosa-frambuesa ring-rosa-frambuesa/40'"
                  >{{ t.estado }}</span>
                </div>
              </div>
            </div>

            <!-- Desktop: tabla con filtros -->
            <table class="min-w-full divide-y divide-azul-verdoso/30 hidden sm:table">
              <thead class="bg-azul-verdoso/50">
                <tr>
                  <th class="text-left text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4">#</th>
                  <th class="text-left text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4">Título</th>
                  <th class="text-left text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4">Tipo</th>
                  <th class="text-left text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4">Prioridad</th>
                  <th class="text-left text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4">Estado</th>
                  <th class="text-right text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4">Monto</th>
                  <th class="text-right text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4">Vencimiento</th>
                  <th class="text-right text-xs font-semibold text-azul-pizarra uppercase tracking-wider py-3 px-4"></th>
                </tr>
              </thead>
              <tbody class="bg-white divide-y divide-azul-verdoso/20">
                <tr v-for="t in ticketsFiltrados" :key="t.id" class="hover:bg-azul-verdoso/30 transition">
                  <td class="font-bold text-morado-profundo py-3 px-4">{{ t.id }}</td>
                  <td class="font-medium text-morado-profundo py-3 px-4">{{ t.titulo }}</td>
                  <td class="text-azul-pizarra py-3 px-4">{{ t.tipo }}</td>
                  <td class="py-3 px-4">
                    <span
                      class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1"
                      :class="'bg-azul-verdoso/20 text-azul-verdoso ring-azul-verdoso/40'"
                    >{{ t.prioridad }}</span>
                  </td>
                  <td class="py-3 px-4">
                    <span
                      class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1"
                      :class="t.estado === 'resuelto' ? 'bg-azul-verdoso/20 text-azul-verdoso ring-azul-verdoso/40' : 'bg-rosa-frambuesa/20 text-rosa-frambuesa ring-rosa-frambuesa/40'"
                    >{{ t.estado }}</span>
                  </td>
                  <td class="text-morado-profundo py-3 px-4">{{ t.monto > 0 ? `$${t.monto.toLocaleString('es-MX')}` : '—' }}</td>
                  <td class="text-azul-pizarra py-3 px-4">{{ t.fecha_vencimiento || '—' }}</td>
                  <td class="text-right py-3 px-4">
                    <button
                      v-if="t.estado === 'abierto'"
                      class="text-azul-pizarra text-xs font-bold hover:text-morado-profundo flex items-center gap-1"
                      @click="resolverTicketAPI(t.id)"
                      title="Marcar resuelto"
                    >
                      <svg class="size-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                      Resuelto
                    </button>
                    <button
                      class="ml-2 text-rosa-frambuesa text-xs font-bold hover:text-rosa-frambuesa flex items-center gap-1"
                      @click="borrarTicket(t.id)"
                      title="Eliminar"
                    >
                      <svg class="size-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      Eliminar
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>

      <p class="pb-2 text-center text-xs text-morado-profundo/40">API: {{ API_URL }}</p>

    <!-- Modal: Detalle de pendiente -->
    <div
      v-if="mostrarModalTicketDetalle"
      class="fixed inset-0 z-50 flex items-end justify-center bg-morado-profundo/60 sm:items-center sm:p-4"
      @click.self="cerrarModalTicketDetalle"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="`Detalle de ${ticketSeleccionado?.titulo}`"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-[var(--radius-lg)] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[var(--radius-lg)] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-azul-verdoso sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-morado-profundo sm:pt-0">{{ ticketSeleccionado?.titulo }}</h2>
          <button type="button" class="icon-btn" @click="cerrarModalTicketDetalle" aria-label="Cerrar">×</button>
        </div>

        <dl class="space-y-3 text-sm">
          <div class="grid grid-cols-2 gap-2">
            <div>
              <dt class="text-xs font-semibold text-azul-pizarra uppercase">Tipo</dt>
              <dd class="text-morado-profundo">{{ ticketSeleccionado?.tipo }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold text-azul-pizarra uppercase">Prioridad</dt>
              <dd
                class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1"
                :class="
                  ticketSeleccionado?.prioridad === 'alta'
                    ? 'bg-azul-verdoso/20 text-rosa-frambuesa ring-rosa-frambuesa/40'
                    : ticketSeleccionado?.prioridad === 'media'
                    ? 'bg-azul-verdoso/20 text-azul-pizarra ring-azul-pizarra/40'
                    : 'bg-azul-verdoso/20 text-azul-verdoso ring-azul-verdoso/40'"
              >{{ ticketSeleccionado?.prioridad }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold text-azul-pizarra uppercase">Estado</dt>
              <dd
                class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1"
                :class="ticketSeleccionado?.estado === 'resuelto' ? 'bg-azul-verdoso/20 text-azul-pizarra ring-azul-verdoso/40' : 'bg-azul-verdoso/20 text-rosa-frambuesa ring-rosa-frambuesa/40'"
              >{{ ticketSeleccionado?.estado }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold text-azul-pizarra uppercase">Monto</dt>
              <dd class="text-morado-profundo">{{ ticketSeleccionado?.monto > 0 ? `$${ticketSeleccionado.monto.toLocaleString('es-MX')}` : '—' }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold text-azul-pizarra uppercase">Vencimiento</dt>
              <dd class="text-azul-pizarra">{{ ticketSeleccionado?.fecha_vencimiento || '—' }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold text-azul-pizarra uppercase">Creado</dt>
              <dd class="text-azul-pizarra">{{ ticketSeleccionado?.creado_en || '—' }}</dd>
            </div>
          </div>

          <div v-if="ticketSeleccionado?.descripcion">
            <dt class="text-xs font-semibold text-azul-pizarra uppercase">Descripción</dt>
            <dd class="text-morado-profundo whitespace-pre-wrap">{{ ticketSeleccionado.descripcion }}</dd>
          </div>

          <div class="mt-4 flex gap-2">
            <button
              type="button"
              class="flex-1 min-h-[var(--control-h)] rounded-[var(--radius-md)] bg-azul-verdoso px-3 text-xs font-bold text-white active:scale-[0.99]"
              @click="editarDesdeDetalle()"
            >
              Editar
            </button>
            <button
              v-if="ticketSeleccionado?.estado === 'abierto'"
              type="button"
              class="flex-1 min-h-[var(--control-h)] rounded-[var(--radius-md)] bg-azul-verdoso px-3 text-xs font-bold text-white active:scale-[0.99]"
              @click="resolverDesdeDetalle()"
            >
              Marcar como resuelto
            </button>
            <button
              type="button"
              class="flex-1 min-h-[var(--control-h)] rounded-[var(--radius-md)]   bg-white px-3 text-xs font-bold text-azul-pizarra active:scale-[0.99]"
              @click="borrarTicket(ticketSeleccionado.value.id)"
            >
              Eliminar
            </button>
          </div>
        </dl>
      </div>
    </div>

    <!-- Modal: Confirmar resolución con comentario -->
    <div
      v-if="mostrarModalResolver"
      class="fixed inset-0 z-50 flex items-center justify-center bg-morado-profundo/60"
      @click.self="mostrarModalResolver = false"
    >
      <div
        role="dialog"
        aria-modal="true"
        class="rounded-xl bg-white p-6 shadow-xl sm:max-w-md sm:p-6"
      >
        <h3 class="mb-3 text-lg font-bold text-morado-profundo">Resolver pendiente</h3>
        <p class="mb-4 text-sm text-morado-profundo/80">Marca como resuelto: <span class="font-bold">{{ ticketParaResolver?.titulo }}</span></p>
        <div class="space-y-3">
          <label class="text-sm font-semibold text-azul-pizarra block">Comentario *</label>
          <textarea
            v-model="comentarioTicketTexto"
            rows="3"
            class="w-full min-h-24 rounded-xl   bg-white px-3 py-2 text-morado-profundo focus:] focus:outline-none"
            placeholder="¿Por qué se resuelve este pendiente?…"
            required
          ></textarea>
          <p v-if="!comentarioTicketTexto.trim()" class="text-[10px] text-rosa-frambuesa mt-1">El comentario es obligatorio.</p>
        </div>
        <div class="mt-6 flex gap-2">
          <button
            type="button"
            class="flex-1 min-h-[var(--control-h)] rounded-[var(--radius-md)]   bg-white px-4 text-sm font-bold text-azul-pizarra active:scale-[0.99]"
            @click="mostrarModalResolver = false"
          >Cancelar</button>
          <button
            type="button"
            class="flex-1 min-h-[var(--control-h)] rounded-[var(--radius-md)] bg-azul-verdoso px-4 text-sm font-bold text-white active:scale-[0.99]"
            @click="confirmarResolverTicket"
            :disabled="guardandoTicket || !comentarioTicketTexto.trim()"
          >
            {{ guardandoTicket ? 'Guardando…' : 'Confirmar resolución' }}
          </button>
        </div>
      </div>
    </div>
    </main>

    <!-- Menú inferior (móvil) -->
    <nav
      class="fixed inset-x-0 bottom-0 z-40  ] bg-morado-profundo/75 border-t border-morado-profundo/30 pb-[env(safe-area-inset-bottom)] shadow-sheet backdrop-blur sm:hidden"
      aria-label="Navegación principal"
    >
      <div class="mx-auto grid max-w-md" :class="esAdmin ? 'grid-cols-4' : 'grid-cols-3'">
        <button
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'agenda' ? 'text-rosa-malva' : 'text-white'"
          :aria-current="vista === 'agenda' ? 'page' : undefined"
          @click="cambiarVista('agenda')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          Agenda
          <span class="h-1 w-8 rounded-full" :class="vista === 'agenda' ? 'bg-rosa-malva' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'clientes' ? 'text-rosa-malva' : 'text-white'"
          :aria-current="vista === 'clientes' ? 'page' : undefined"
          @click="cambiarVista('clientes')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="9" cy="8" r="3.5" /><path d="M3 20c.8-3.2 3-5 6-5s5.2 1.8 6 5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 15.2c2.4.3 4 1.8 4.6 4.3" />
          </svg>
          Clientes
          <span class="h-1 w-8 rounded-full" :class="vista === 'clientes' ? 'bg-rosa-malva' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'historial' ? 'text-rosa-malva' : 'text-white'"
          :aria-current="vista === 'historial' ? 'page' : undefined"
          @click="cambiarVista('historial')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
          </svg>
          Historial
          <span class="h-1 w-8 rounded-full" :class="vista === 'historial' ? 'bg-rosa-malva' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'pendientes' ? 'text-rosa-malva' : 'text-white'"
          :aria-current="vista === 'pendientes' ? 'page' : undefined"
          @click="cambiarVista('pendientes')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="7" /><path d="M8.21 13.82 7 23m5.8 4 1.19-1.19m7.59-7.59L19 23" />
          </svg>
          Pendientes
          <span class="h-1 w-8 rounded-full" :class="vista === 'pendientes' ? 'bg-rosa-malva' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
      </div>
    </nav>

    <!-- Agregar / editar cliente: bottom-sheet en móvil, modal en escritorio -->
    <div
      v-if="mostrarModalCliente"
      class="fixed inset-0 z-50 flex items-end justify-center bg-morado-profundo/60 sm:items-center sm:p-4"
      @click.self="cerrarModalCliente"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="clienteEditando ? 'Editar cliente' : 'Agregar cliente'"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-[var(--radius-lg)] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[var(--radius-lg)] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-azul-verdoso/10-dark sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-morado-profundo sm:pt-0">{{ clienteEditando ? 'Editar cliente' : 'Agregar cliente' }}</h2>
          <button type="button" class="icon-btn" @click="cerrarModalCliente" aria-label="Cerrar">×</button>
        </div>
        <form class="space-y-3.5" @submit.prevent="guardarCliente">
          <div>
            <label class="label" for="cliente-nombre">Nombre *</label>
            <input id="cliente-nombre" v-model="nuevoCliente.nombre" class="input" type="text" autocomplete="name" placeholder="Ej. Ana Pérez" required />
          </div>
          <div>
            <label class="label" for="cliente-domicilio">Domicilio</label>
            <input id="cliente-domicilio" v-model="nuevoCliente.domicilio" class="input" type="text" autocomplete="street-address" placeholder="Calle y número (opcional)" />
          </div>
          <div>
            <label class="label" for="cliente-telefono">Teléfono</label>
            <input id="cliente-telefono" v-model="nuevoCliente.telefono" class="input" type="tel" inputmode="tel" autocomplete="tel" placeholder="555-000-0000 (opcional)" />
          </div>
          <div class="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:gap-3">
            <button type="button" class="btn-secondary flex-1" @click="cerrarModalCliente">Cancelar</button>
            <button type="submit" class="btn-primary flex-1" :disabled="guardandoCliente">
              {{ guardandoCliente ? 'Guardando…' : clienteEditando ? 'Guardar cambios' : 'Agregar cliente' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Agregar / editar cita: bottom-sheet en móvil, modal en escritorio -->
    <div
      v-if="mostrarModalCita"
      class="fixed inset-0 z-50 flex items-end justify-center bg-morado-profundo/60 sm:items-center sm:p-4"
      @click.self="cerrarModalCita"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="citaEditando ? 'Editar cita' : 'Agregar cita'"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-[var(--radius-lg)] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[var(--radius-lg)] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-azul-verdoso/10-dark sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-morado-profundo sm:pt-0">{{ citaEditando ? 'Editar cita' : 'Agregar cita' }}</h2>
          <button type="button" class="icon-btn" @click="cerrarModalCita" aria-label="Cerrar">×</button>
        </div>
        <form class="space-y-3.5" @submit.prevent="confirmarCita">
          <div>
            <label class="label" for="cita-cliente">Cliente *</label>
            <select id="cita-cliente" v-model="nuevaCita.id_cliente" class="input" required :disabled="!clientes.length">
              <option value="" disabled>{{ clientes.length ? 'Selecciona un cliente' : 'Sin clientes: agrega uno primero' }}</option>
              <option v-for="cliente in clientes" :key="cliente.id" :value="cliente.id">
                {{ cliente.nombre }}{{ cliente.telefono ? ` · ${cliente.telefono}` : '' }}
              </option>
            </select>
            <button
              v-if="!clientes.length"
              type="button"
              class="flex min-h-11 items-center text-sm font-bold text-azul-pizarra"
              @click="cerrarModalCita(); abrirNuevoCliente()"
            >Agregar cliente primero</button>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="cita-fecha">Fecha *</label>
              <input id="cita-fecha" v-model="nuevaCita.fecha" class="input" type="date" required />
            </div>
            <div>
              <label class="label" for="cita-hora">Hora *</label>
              <input id="cita-hora" v-model="nuevaCita.hora" class="input" type="time" required />
            </div>
          </div>
          <div class="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:gap-3">
            <button type="button" class="btn-secondary flex-1" @click="cerrarModalCita">Cancelar</button>
            <button type="submit" class="btn-primary flex-1" :disabled="guardandoCita || !clientes.length">
              {{ guardandoCita ? 'Guardando…' : citaEditando ? 'Guardar cambios' : 'Confirmar cita' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Nuevo / editar pendiente (ticket) -->
    <div
      v-if="mostrarModalTicket"
      class="fixed inset-0 z-50 flex items-end justify-center bg-morado-profundo/60 sm:items-center sm:p-4"
      @click.self="cerrarModalTicket"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="ticketEditando ? 'Editar pendiente' : 'Nuevo pendiente'"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-[var(--radius-lg)] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[var(--radius-lg)] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-azul-verdoso sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-morado-profundo sm:pt-0">{{ ticketEditando ? 'Editar pendiente' : 'Nuevo pendiente' }}</h2>
          <button type="button" class="icon-btn" @click="cerrarModalTicket" aria-label="Cerrar">×</button>
        </div>
        <form class="space-y-3.5" @submit.prevent="guardarTicket">
          <div>
            <label class="label" for="ticket-titulo">Título *</label>
            <input id="ticket-titulo" v-model="nuevoTicket.titulo" class="input" type="text" autocomplete="off" placeholder="Ej. Cambio de aceite unidad X" required />
          </div>
          <div>
            <label class="label" for="ticket-descripcion">Descripción</label>
            <textarea id="ticket-descripcion" v-model="nuevoTicket.descripcion" rows="3" class="input" placeholder="Detalles del pendiente..."></textarea>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="ticket-tipo">Tipo</label>
              <select id="ticket-tipo" v-model="nuevoTicket.tipo" class="input">
                <option value="mantenimiento">Mantenimiento</option>
                <option value="pago">Pago</option>
                <option value="servicio">Servicio</option>
              </select>
            </div>
            <div>
              <label class="label" for="ticket-prioridad">Prioridad</label>
              <select id="ticket-prioridad" v-model="nuevoTicket.prioridad" class="input">
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="ticket-monto">Monto</label>
              <input id="ticket-monto" v-model="nuevoTicket.monto" class="input" type="number" step="0.01" min="0" placeholder="0.00" />
            </div>
            <div>
              <label class="label" for="ticket-fecha-vencimiento">Fecha de vencimiento</label>
              <input id="ticket-fecha-vencimiento" v-model="nuevoTicket.fecha_vencimiento" class="input" type="date" />
            </div>
          </div>
          <div class="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:gap-3">
            <button type="button" class="btn-secondary flex-1" @click="cerrarModalTicket">Cancelar</button>
            <button type="submit" class="btn-primary flex-1" :disabled="guardandoTicket">
              {{ guardandoTicket ? 'Guardando…' : ticketEditando ? 'Actualizar pendiente' : 'Crear pendiente' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Detalle: bottom-sheet en móvil, modal centrado en escritorio -->
    <div
      v-if="citaSeleccionada"
      class="fixed inset-0 z-50 flex items-end justify-center bg-morado-profundo/60 sm:items-center sm:p-4"
      @click.self="cerrarModal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Detalle de la cita"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-[var(--radius-lg)] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[var(--radius-lg)] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-azul-verdoso/10-dark sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-morado-profundo sm:pt-0">Detalle de la cita</h2>
          <button type="button" class="icon-btn" @click="cerrarModal" aria-label="Cerrar">×</button>
        </div>

        <dl class="mb-5 grid grid-cols-2 gap-x-4 gap-y-3.5 text-sm">
          <div class="min-w-0">
            <dt class="text-morado-profundo/60">Cliente</dt>
            <dd class="break-words font-bold text-morado-profundo">{{ citaSeleccionada.cliente_nombre }}</dd>
          </div>
          <div class="min-w-0">
            <dt class="text-morado-profundo/60">Teléfono</dt>
            <dd class="break-words font-semibold">
              <a v-if="citaSeleccionada.cliente_telefono" :href="`tel:${citaSeleccionada.cliente_telefono}`" class="text-azul-pizarra">
                {{ citaSeleccionada.cliente_telefono }}
              </a>
              <span v-else>—</span>
            </dd>
          </div>
          <div>
            <dt class="text-morado-profundo/60">Fecha</dt>
            <dd class="font-semibold text-morado-profundo">{{ formatearFecha(citaSeleccionada.fecha) }}</dd>
          </div>
          <div>
            <dt class="text-morado-profundo/60">Hora</dt>
            <dd class="font-semibold text-morado-profundo">{{ citaSeleccionada.hora }}</dd>
          </div>
          <div>
            <dt class="text-morado-profundo/60">Estado</dt>
            <dd class="mt-0.5"><span :class="claseEstado(citaSeleccionada.estado)">{{ etiquetasEstado[citaSeleccionada.estado] || citaSeleccionada.estado }}</span></dd>
          </div>
        </dl>

        <p v-if="cargandoServicio" class="mb-4 text-sm text-morado-profundo/60">Consultando servicio ligado…</p>

        <div v-else-if="servicioDeCita" class="mb-4 rounded-2xl bg-azul-verdoso/5 p-4 text-sm ring-1 ring-azul-verdoso/20">
          <p class="mb-2 font-bold text-azul-verdoso">Servicio ya registrado</p>
          <dl class="grid grid-cols-2 gap-2.5 text-azul-verdoso">
            <div><dt class="text-azul-verdoso">Vehículo</dt><dd class="font-semibold capitalize">{{ servicioDeCita.tipo_vehiculo }}</dd></div>
            <div><dt class="text-azul-verdoso">Tipo de servicio</dt><dd class="font-semibold capitalize">{{ servicioDeCita.tipo_servicio }}</dd></div>
            <div><dt class="text-azul-verdoso">Costo</dt><dd class="font-semibold">{{ dinero(servicioDeCita.costo) }}</dd></div>
            <div><dt class="text-azul-verdoso">Realizado</dt><dd class="font-semibold">{{ formatearFechaHora(servicioDeCita.realizado_en) }}</dd></div>
          </dl>
        </div>

        <div v-else-if="citaSeleccionada.estado === 'cancelada'" class="mb-4 rounded-2xl bg-rosa-frambuesa/10 p-4 text-sm font-medium text-rosa-frambuesa ring-1 ring-rosa-frambuesa/20">
          Esta cita está cancelada, por lo que no se le puede registrar un servicio.
        </div>

        <template v-else>
          <form v-if="mostrarFormularioServicio" class="space-y-3.5" @submit.prevent="confirmarServicio">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="servicio-vehiculo">Vehículo *</label>
                <select id="servicio-vehiculo" v-model="servicio.tipo_vehiculo" class="input" required>
                  <option value="auto">Auto</option>
                  <option value="suv">SUV</option>
                </select>
              </div>
              <div>
                <label class="label" for="servicio-tipo">Servicio *</label>
                <select id="servicio-tipo" v-model="servicio.tipo_servicio" class="input" required>
                  <option value="sencillo">Sencillo</option>
                  <option value="completo">Completo</option>
                </select>
              </div>
            </div>
            <div>
              <label class="label" for="servicio-costo">Costo *</label>
              <input id="servicio-costo" v-model="servicio.costo" class="input" type="number" inputmode="decimal" min="0" step="0.01" placeholder="Ej. 250" required />
            </div>
            <div>
              <label class="label" for="servicio-fecha">Fecha y hora de realización</label>
              <input id="servicio-fecha" v-model="servicio.realizado_en" class="input" type="datetime-local" />
            </div>
            <div class="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:gap-3">
              <button type="button" class="btn-secondary flex-1" @click="mostrarFormularioServicio = false">Volver</button>
              <button type="submit" class="btn-primary flex-1" :disabled="guardandoServicio">
                {{ guardandoServicio ? 'Guardando…' : 'Confirmar servicio' }}
              </button>
            </div>
          </form>
          <button v-else type="button" class="btn-primary w-full" @click="mostrarFormularioServicio = true">
            Registrar servicio
          </button>
        </template>

        <button
          v-if="!servicioDeCita && (citaSeleccionada.estado === 'programada' || citaSeleccionada.estado === 'en_curso')"
          type="button"
          class="btn-secondary mt-4 w-full"
          @click="abrirEditarCita"
        >
          Editar cita
        </button>

        <button
          v-if="!servicioDeCita && (citaSeleccionada.estado === 'programada' || citaSeleccionada.estado === 'en_curso')"
          type="button"
          class="mt-4 flex min-h-[var(--control-h)] w-full items-center justify-center rounded-[var(--radius-md)]  -200 bg-white px-4 text-base font-bold text-rosa-frambuesa transition active:scale-[0.99] hover:bg-rosa-frambuesa/10"
          @click="cancelarCita"
        >
          Cancelar esta cita
        </button>
      </div>
    </div>
  </div>
</template>
