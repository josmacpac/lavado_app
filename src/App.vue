<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  API_URL,
  actualizarCliente,
  cambiarEstadoCita,
  actualizarCita,
  crearCita,
  crearCliente,
  obtenerAgenda,
  obtenerClientes,
  obtenerResumen,
  obtenerServicios,
  obtenerServiciosDeCita,
  registrarServicio,
  verificarSesion,
  logout,
} from './api'
import { clearSession, getToken, getUsuario, onUnauthorized } from './auth'
import LoginView from './LoginView.vue'
import UsuariosView from './UsuariosView.vue'

const clientes = ref([])
const agenda = ref([])
const resumen = ref(null)
const cargando = ref(true)
const mensaje = ref(null)

const guardandoCliente = ref(false)
const guardandoCita = ref(false)
const guardandoServicio = ref(false)
const cargandoServicio = ref(false)

const nuevoCliente = reactive({ nombre: '', domicilio: '', telefono: '' })
const nuevaCita = reactive({ id_cliente: '', fecha: hoyLocal(), hora: '09:00' })
const servicio = reactive({
  tipo_vehiculo: 'auto',
  tipo_servicio: 'sencillo',
  costo: '',
  realizado_en: '',
})

const citaSeleccionada = ref(null)
const servicioDeCita = ref(null)
const mostrarFormularioServicio = ref(false)

// Modales de cliente (agregar/editar) y de cita
const mostrarModalCliente = ref(false)
const mostrarModalCita = ref(false)
const clienteEditando = ref(null)
const busquedaClientes = ref('')
const citaEditando = ref(null)

const sesion = ref(getUsuario())
const fase = ref(getToken() ? 'cargando' : 'login')
const esAdmin = computed(() => sesion.value?.rol === 'admin')
let offUnauthorized = null

// --- Vistas: agenda por día e historial de servicios ---
const vista = ref('agenda')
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
    programada: 'bg-mist text-primary-800 ring-aqua-dark/40',
    en_curso: 'bg-primary-500/10 text-primary-700 ring-primary-500/30',
    completada: 'bg-mint-400/40 text-mint-800 ring-mint-600/30',
    cancelada: 'bg-rose-100 text-rose-700 ring-rose-200',
  }
  return base + (colores[estado] || 'bg-slate-100 text-slate-600 ring-slate-200')
}

const citasPendientes = computed(() =>
  agenda.value.filter((c) => c.estado === 'programada' || c.estado === 'en_curso').length,
)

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

const semanaTexto = computed(
  () => `${formatearDiaMes(lunesDe(diaSeleccionado.value))} – ${formatearDiaMes(domingoDe(diaSeleccionado.value))}`,
)

function citasEnDia(fecha) {
  return agenda.value.filter((c) => c.fecha === fecha).length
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
  const [clientesRes, agendaRes, resumenRes] = await Promise.allSettled([
    obtenerClientes(),
    obtenerAgenda(),
    obtenerResumen(lunes, sumarDias(lunes, 6)),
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
  const fallo = [clientesRes, agendaRes, resumenRes].find((r) => r.status === 'rejected')
  if (fallo) {
    mostrarMensaje('error', fallo.reason.message)
  }
  cargando.value = false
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
  <div v-else-if="fase === 'cargando'" class="grid min-h-screen place-items-center bg-mist">
    <p class="text-sm font-semibold text-slate-500">Verificando sesión…</p>
  </div>
  <div v-else class="min-h-screen bg-gradient-to-b from-mist via-mist-light to-white text-slate-800">
    <header class="bg-gradient-to-r from-primary-800 via-primary-600 to-water-600 text-white shadow-card sm:sticky sm:top-0 sm:z-40">
      <div class="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:flex-row sm:items-center sm:justify-between sm:py-5">
        <div class="flex items-center gap-3">
          <div class="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25" aria-hidden="true">
            <svg class="size-6 text-aqua" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.7s6.5 6.9 6.5 11.1a6.5 6.5 0 1 1-13 0C5.5 9.6 12 2.7 12 2.7Z" /></svg>
          </div>
          <div class="min-w-0">
            <h1 class="text-xl font-bold leading-tight tracking-tight sm:text-3xl">Lavado de Autos</h1>
            <p class="mt-0.5 text-sm text-mist/90">Clientes, agenda y servicios</p>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2 sm:flex sm:gap-3">
          <div class="min-w-0 rounded-2xl bg-white/15 px-3 py-2 text-center ring-1 ring-white/20 sm:min-w-28 sm:px-4">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-aqua">Pendientes</p>
            <p class="text-lg font-bold leading-tight sm:text-xl">{{ citasPendientes }}</p>
          </div>
          <div class="min-w-0 rounded-2xl bg-white/15 px-3 py-2 text-center ring-1 ring-white/20 sm:min-w-28 sm:px-4" title="Ingresos de la semana en curso (lunes a domingo)">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-aqua">Ingresos semana</p>
            <p class="truncate text-lg font-bold leading-tight sm:text-xl">{{ resumen ? dinero(resumen.ingresos) : '—' }}</p>
          </div>
          <div class="col-span-2 flex items-center justify-center gap-2 sm:col-auto">
            <span class="hidden text-sm font-semibold text-white/90 sm:inline">{{ sesion?.usuario }}</span>
            <button type="button" class="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25" @click="cerrarSesion">
              Salir
            </button>
          </div>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl space-y-4 px-3 py-4 pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:space-y-6 sm:px-4 sm:py-6 sm:pb-6">
      <div
        v-if="mensaje"
        class="flex items-start justify-between gap-2 rounded-2xl px-4 py-3 shadow-sm ring-1"
        :class="mensaje.tipo === 'ok' ? 'bg-mint-100 text-mint-800 ring-mint-600/20' : 'bg-rose-100 text-rose-800 ring-rose-200'"
      >
        <p class="pt-2 text-sm font-semibold">{{ mensaje.texto }}</p>
        <button type="button" class="icon-btn -mr-2 bg-transparent" @click="mensaje = null" aria-label="Cerrar mensaje">×</button>
      </div>

      <!-- Menú de vistas (escritorio): pestañas; en móvil va abajo, fijo -->
      <div class="hidden sm:block">
        <div class="inline-flex rounded-full bg-white p-1 shadow-card ring-1 ring-mist-dark/40" role="tablist" aria-label="Vistas">
          <button
            type="button"
            role="tab"
            :aria-selected="vista === 'agenda'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'agenda' ? 'bg-gradient-to-r from-primary-600 to-water-700 text-white shadow' : 'text-primary-800 hover:bg-mist'"
            @click="cambiarVista('agenda')"
          >Agenda</button>
          <button
            type="button"
            role="tab"
            :aria-selected="vista === 'clientes'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'clientes' ? 'bg-gradient-to-r from-primary-600 to-water-700 text-white shadow' : 'text-primary-800 hover:bg-mist'"
            @click="cambiarVista('clientes')"
          >Clientes</button>
<button
            type="button"
            role="tab"
            :aria-selected="vista === 'historial'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'historial' ? 'bg-gradient-to-r from-primary-600 to-water-700 text-white shadow-card' : 'text-primary-800 hover:bg-mist'"
            @click="cambiarVista('historial')"
          >Historial</button>
          <button
            v-if="esAdmin"
            type="button"
            role="tab"
            :aria-selected="vista === 'usuarios'"
            class="min-h-11 rounded-full px-6 text-sm font-bold transition"
            :class="vista === 'usuarios' ? 'bg-gradient-to-r from-primary-600 to-water-700 text-white shadow-card' : 'text-primary-800 hover:bg-mist'"
            @click="cambiarVista('usuarios')"
          >Usuarios</button>
        </div>
      </div>

      <template v-if="vista === 'agenda'">
        <section id="seccion-agenda" class="card scroll-mt-4 overflow-hidden p-0 sm:scroll-mt-24">
          <div class="flex items-center justify-between gap-3 border-b border-mist px-4 py-3.5 sm:px-5">
            <h2 class="flex items-center gap-2 text-lg font-bold text-primary-900">
              <span class="size-2.5 shrink-0 rounded-full bg-primary-500" aria-hidden="true"></span>Agenda
            </h2>
            <button type="button" class="btn-secondary min-h-11 px-4 text-sm" :disabled="cargando" @click="cargarTodo">
              {{ cargando ? 'Cargando…' : 'Actualizar' }}
            </button>
          </div>

          <!-- Selector de día: filtro por fecha + días deslizable -->
          <div class="px-4 pt-4 sm:px-5">
            <div class="flex items-end justify-between gap-3">
              <div class="min-w-0">
                <p class="text-sm font-semibold text-primary-900/80">Día</p>
                <p class="truncate text-xs text-slate-500">Semana: {{ semanaTexto }}</p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  class="btn-secondary min-h-11 px-3.5 text-sm"
                  :disabled="diaSeleccionado === hoyLocal()"
                  @click="irAHoy"
                >Hoy</button>
                <div>
                  <label class="sr-only" for="filtro-fecha">Seleccionar fecha</label>
                  <input id="filtro-fecha" v-model="diaSeleccionado" type="date" class="input min-h-11 w-auto px-2.5" />
                </div>
              </div>
            </div>

            <div class="mt-3 flex items-center gap-1.5">
              <button type="button" class="icon-btn" @click="irADia(-1)" aria-label="Día anterior">‹</button>
              <div ref="stripRef" class="no-scrollbar relative flex flex-1 gap-2 overflow-x-auto py-0.5">
                <button
                  v-for="fecha in diasStrip"
                  :key="fecha"
                  type="button"
                  :data-fecha="fecha"
                  :aria-label="formatearFecha(fecha)"
                  :aria-pressed="fecha === diaSeleccionado"
                  class="flex w-[4.25rem] shrink-0 flex-col items-center rounded-2xl border-2 px-1 py-2 transition active:scale-95"
                  :class="fecha === diaSeleccionado
                    ? 'border-transparent bg-gradient-to-b from-primary-600 to-water-700 text-white shadow-card'
                    : fecha === hoyLocal()
                      ? 'border-mist bg-white text-slate-700 ring-2 ring-mint-400 hover:border-aqua-dark/50'
                      : 'border-mist bg-white text-slate-600 hover:border-aqua-dark/50'"
                  @click="diaSeleccionado = fecha"
                >
                  <span class="text-[11px] font-bold uppercase tracking-wide opacity-80">{{ etiquetaDia(fecha) }}</span>
                  <span class="text-lg font-bold leading-tight">{{ Number(fecha.slice(8)) }}</span>
                  <span class="text-[11px] font-medium opacity-75">{{ etiquetaMes(fecha) }}</span>
                  <span
                    v-if="citasEnDia(fecha)"
                    class="mt-1 rounded-full px-1.5 text-[10px] font-bold leading-4"
                    :class="fecha === diaSeleccionado ? 'bg-mint-400 text-mint-900' : 'bg-mist text-primary-800'"
                  >{{ citasEnDia(fecha) }}</span>
                </button>
              </div>
              <button type="button" class="icon-btn" @click="irADia(1)" aria-label="Día siguiente">›</button>
            </div>
            <p class="mt-1.5 text-center text-[11px] text-slate-400 sm:hidden">Desliza para ver otros días</p>
          </div>

          <div class="mt-4 border-y border-mist bg-mist-light px-4 py-2.5 sm:px-5">
            <p class="font-semibold text-primary-900">
              Citas del {{ formatearFecha(diaSeleccionado) }}
              <span class="font-medium text-slate-500">({{ citasDelDia.length }})</span>
            </p>
          </div>

          <p v-if="cargando" class="px-5 py-10 text-center text-sm text-slate-500">Cargando citas…</p>
          <div v-else-if="!citasDelDia.length" class="px-5 py-8 text-center">
            <p class="text-sm text-slate-500">Sin citas este día.</p>
            <button type="button" class="btn-primary mt-3.5" @click="agendarEsteDia">Agendar cita este día</button>
          </div>
          <ul v-else class="space-y-2.5 bg-mist-light/60 p-3 sm:space-y-3 sm:p-4">
            <li v-for="cita in citasDelDia" :key="cita.id">
              <button
                type="button"
                class="flex w-full gap-3 rounded-2xl border border-mist bg-white p-3.5 text-left shadow-sm transition active:scale-[0.99] hover:border-aqua-dark/40 sm:p-4"
                @click="abrirCita(cita)"
              >
                <div class="w-16 shrink-0 self-start rounded-xl bg-mist px-2 py-2 text-center ring-1 ring-aqua-dark/20">
                  <p class="text-base font-bold leading-none text-primary-700">{{ cita.hora }}</p>
                  <p class="mt-1.5 text-[11px] font-medium leading-tight text-slate-500">{{ etiquetaDia(cita.fecha) }} {{ Number(cita.fecha.slice(8)) }}</p>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-start justify-between gap-2">
                    <p class="min-w-0 font-bold text-slate-800">{{ cita.cliente_nombre }}</p>
                    <span :class="claseEstado(cita.estado)">{{ etiquetasEstado[cita.estado] || cita.estado }}</span>
                  </div>
                  <p class="mt-1 truncate text-sm text-slate-500">{{ cita.cliente_telefono || 'Sin teléfono' }}</p>
                  <p class="mt-0.5 text-xs font-semibold text-water-700">Toca para ver detalles</p>
                </div>
              </button>
            </li>
          </ul>
        </section>

        <section class="card">
          <div class="grid gap-3 sm:grid-cols-2">
            <button type="button" class="btn-secondary w-full" @click="abrirNuevoCliente">+ Agregar cliente</button>
            <button type="button" class="btn-primary w-full" @click="abrirNuevaCita">+ Agregar cita</button>
          </div>
          <p class="mt-3 text-center text-xs text-slate-500">Agrega un cliente, agenda su cita y al tocarla registra el servicio.</p>
        </section>
      </template>

      <template v-else-if="vista === 'clientes'">
        <section class="card p-0 overflow-hidden">
          <div class="flex items-center justify-between gap-3 border-b border-mist px-4 py-3.5 sm:px-5">
            <h2 class="flex items-center gap-2 text-lg font-bold text-primary-900">
              <span class="size-2.5 shrink-0 rounded-full bg-aqua-dark" aria-hidden="true"></span>Clientes ({{ clientes.length }})
            </h2>
            <button type="button" class="btn-primary min-h-11 px-4 text-sm" @click="abrirNuevoCliente">+ Agregar</button>
          </div>

          <div class="px-4 pt-4 sm:px-5">
            <label class="sr-only" for="buscar-cliente">Buscar cliente</label>
            <input
              id="buscar-cliente"
              v-model="busquedaClientes"
              type="search"
              class="input"
              placeholder="Buscar por nombre, domicilio o teléfono…"
              autocomplete="off"
            />
          </div>

          <p v-if="cargando" class="px-5 py-10 text-center text-sm text-slate-500">Cargando clientes…</p>
          <div v-else-if="!clientes.length" class="px-5 py-8 text-center">
            <p class="text-sm text-slate-500">Todavía no hay clientes.</p>
            <button type="button" class="btn-primary mt-3.5" @click="abrirNuevoCliente">Agregar el primero</button>
          </div>
          <div v-else-if="!clientesFiltrados.length" class="px-5 py-8 text-center">
            <p class="text-sm text-slate-500">Sin resultados para “{{ busquedaClientes }}”.</p>
            <button type="button" class="btn-secondary mt-3.5" @click="busquedaClientes = ''">Limpiar búsqueda</button>
          </div>
          <ul v-else class="divide-y divide-mist px-4 pb-2 sm:px-5">
            <li v-for="cliente in clientesFiltrados" :key="cliente.id" class="flex items-center justify-between gap-3 py-3.5">
              <div class="min-w-0 flex-1">
                <p class="font-bold text-slate-800">{{ cliente.nombre }}</p>
                <p class="truncate text-sm text-slate-500">{{ cliente.domicilio || 'Sin domicilio' }}</p>
                <a
                  v-if="cliente.telefono"
                  :href="`tel:${cliente.telefono}`"
                  class="inline-flex min-h-8 items-center text-sm font-semibold text-water-700"
                >{{ cliente.telefono }}</a>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  class="btn-secondary min-h-11 px-3.5 text-sm"
                  :aria-label="`Editar contacto de ${cliente.nombre}`"
                  @click="abrirEditarCliente(cliente)"
                >Editar</button>
                <button type="button" class="btn-mint" @click="agendarCliente(cliente.id)">Agendar</button>
              </div>
            </li>
          </ul>
        </section>
      </template>

      <template v-else-if="vista === 'historial'">
        <section class="card p-0 overflow-hidden">
          <div class="flex items-center justify-between gap-3 border-b border-mist px-4 py-3.5 sm:px-5">
            <h2 class="flex items-center gap-2 text-lg font-bold text-primary-900">
              <span class="size-2.5 shrink-0 rounded-full bg-mint-400" aria-hidden="true"></span>Historial de servicios
            </h2>
            <button type="button" class="btn-secondary min-h-11 px-4 text-sm" :disabled="cargandoServicios" @click="cargarServicios">
              {{ cargandoServicios ? 'Cargando…' : 'Actualizar' }}
            </button>
          </div>

          <div class="px-4 pt-4 sm:px-5">
            <div class="flex flex-wrap gap-2" role="group" aria-label="Periodo del historial">
              <button
                v-for="opcion in opcionesFiltroHistorial"
                :key="opcion.valor"
                type="button"
                class="min-h-11 rounded-full px-4 text-sm font-bold transition active:scale-95"
                :class="filtroHistorial === opcion.valor
                  ? 'bg-gradient-to-r from-primary-600 to-water-700 text-white shadow-card'
                  : 'bg-white text-primary-800 ring-2 ring-mist-dark/60 hover:ring-aqua-dark/50'"
                :aria-pressed="filtroHistorial === opcion.valor"
                @click="cambiarFiltroHistorial(opcion.valor)"
              >{{ opcion.texto }}</button>
            </div>

            <div class="mt-3.5 grid grid-cols-2 gap-2.5">
              <div class="rounded-2xl bg-mist p-3.5 text-center ring-1 ring-aqua-dark/20">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-primary-700/70">Servicios</p>
                <p class="text-xl font-bold leading-tight text-primary-900">{{ servicios.length }}</p>
              </div>
              <div class="rounded-2xl bg-mint-100 p-3.5 text-center ring-1 ring-mint-600/20">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-mint-800/80">Total pagado</p>
                <p class="truncate text-xl font-bold leading-tight text-mint-800">{{ dinero(totalHistorial) }}</p>
              </div>
            </div>
            <p class="mt-2 text-center text-xs font-medium capitalize text-slate-500">{{ periodoHistorialTexto }}</p>
          </div>

          <p v-if="cargandoServicios" class="px-5 py-10 text-center text-sm text-slate-500">Cargando servicios…</p>
          <div v-else-if="!servicios.length" class="px-5 py-8 text-center">
            <p class="text-sm text-slate-500">Sin servicios realizados en este periodo.</p>
            <button
              v-if="filtroHistorial !== 'todo'"
              type="button"
              class="btn-primary mt-3.5"
              @click="cambiarFiltroHistorial('todo')"
            >Ver todo el historial</button>
          </div>
          <ul v-else class="space-y-2.5 bg-mist-light/60 p-3 sm:space-y-3 sm:p-4">
            <li v-for="s in servicios" :key="s.id">
              <article class="flex items-center gap-3 rounded-2xl border border-mist bg-white p-3.5 shadow-sm sm:p-4">
                <div class="w-16 shrink-0 self-start rounded-xl bg-mist px-2 py-2 text-center ring-1 ring-aqua-dark/20">
                  <p class="text-base font-bold leading-none text-primary-700">{{ Number(s.realizado_en.slice(8, 10)) }}</p>
                  <p class="mt-1 text-[11px] font-medium leading-tight text-slate-500">
                    {{ etiquetaDia(s.realizado_en.slice(0, 10)) }} {{ etiquetaMes(s.realizado_en.slice(0, 10)) }}
                  </p>
                  <p class="text-[11px] font-medium text-slate-500">{{ s.realizado_en.slice(11, 16) }}</p>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="truncate font-bold text-slate-800">{{ s.cliente_nombre }}</p>
                  <p class="mt-0.5 truncate text-sm capitalize text-slate-500">{{ s.tipo_servicio }} · {{ s.tipo_vehiculo }}</p>
                </div>
                <div class="shrink-0 text-right">
                  <p class="text-lg font-bold leading-tight text-primary-700">{{ dinero(s.costo) }}</p>
                  <p class="text-[10px] font-bold uppercase tracking-wide text-mint-700">Pagado</p>
                </div>
              </article>
            </li>
          </ul>
        </section>
      </template>

      <template v-else-if="vista === 'usuarios' && esAdmin">
        <UsuariosView />
      </template>

      <p class="pb-2 text-center text-xs text-slate-400">API: {{ API_URL }}</p>
    </main>

    <!-- Menú inferior (móvil) -->
    <nav
      class="fixed inset-x-0 bottom-0 z-40 border-t border-mist-dark/60 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-sheet backdrop-blur sm:hidden"
      aria-label="Navegación principal"
    >
      <div class="mx-auto grid max-w-md" :class="esAdmin ? 'grid-cols-4' : 'grid-cols-3'">
        <button
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'agenda' ? 'text-primary-700' : 'text-slate-500'"
          :aria-current="vista === 'agenda' ? 'page' : undefined"
          @click="cambiarVista('agenda')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          Agenda
          <span class="h-1 w-8 rounded-full" :class="vista === 'agenda' ? 'bg-mint-400' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'clientes' ? 'text-primary-700' : 'text-slate-500'"
          :aria-current="vista === 'clientes' ? 'page' : undefined"
          @click="cambiarVista('clientes')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="9" cy="8" r="3.5" /><path d="M3 20c.8-3.2 3-5 6-5s5.2 1.8 6 5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 15.2c2.4.3 4 1.8 4.6 4.3" />
          </svg>
          Clientes
          <span class="h-1 w-8 rounded-full" :class="vista === 'clientes' ? 'bg-mint-400' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'historial' ? 'text-primary-700' : 'text-slate-500'"
          :aria-current="vista === 'historial' ? 'page' : undefined"
          @click="cambiarVista('historial')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
          </svg>
          Historial
          <span class="h-1 w-8 rounded-full" :class="vista === 'historial' ? 'bg-mint-400' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
        <button
          v-if="esAdmin"
          type="button"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition"
          :class="vista === 'usuarios' ? 'text-primary-700' : 'text-slate-500'"
          :aria-current="vista === 'usuarios' ? 'page' : undefined"
          @click="cambiarVista('usuarios')"
        >
          <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" /><path d="M5 20c0-3.3 3.1-5 7-5s7 1.7 7 5" />
          </svg>
          Usuarios
          <span class="h-1 w-8 rounded-full" :class="vista === 'usuarios' ? 'bg-mint-400' : 'bg-transparent'" aria-hidden="true"></span>
        </button>
      </div>
    </nav>

    <!-- Agregar / editar cliente: bottom-sheet en móvil, modal en escritorio -->
    <div
      v-if="mostrarModalCliente"
      class="fixed inset-0 z-50 flex items-end justify-center bg-primary-950/60 sm:items-center sm:p-4"
      @click.self="cerrarModalCliente"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="clienteEditando ? 'Editar cliente' : 'Agregar cliente'"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-t-[1.75rem] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[1.75rem] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-mist-dark sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-primary-900 sm:pt-0">{{ clienteEditando ? 'Editar cliente' : 'Agregar cliente' }}</h2>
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
      class="fixed inset-0 z-50 flex items-end justify-center bg-primary-950/60 sm:items-center sm:p-4"
      @click.self="cerrarModalCita"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="citaEditando ? 'Editar cita' : 'Agregar cita'"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-t-[1.75rem] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[1.75rem] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-mist-dark sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-primary-900 sm:pt-0">{{ citaEditando ? 'Editar cita' : 'Agregar cita' }}</h2>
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
              class="flex min-h-11 items-center text-sm font-bold text-water-700"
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

    <!-- Detalle: bottom-sheet en móvil, modal centrado en escritorio -->
    <div
      v-if="citaSeleccionada"
      class="fixed inset-0 z-50 flex items-end justify-center bg-primary-950/60 sm:items-center sm:p-4"
      @click.self="cerrarModal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Detalle de la cita"
        class="max-h-[92dvh] w-full overflow-y-auto rounded-t-[1.75rem] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-sheet sm:max-w-md sm:rounded-[1.75rem] sm:pt-5"
      >
        <div class="mx-auto mb-3 h-1.5 w-12 rounded-full bg-mist-dark sm:hidden" aria-hidden="true"></div>
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="pt-2 text-xl font-bold text-primary-900 sm:pt-0">Detalle de la cita</h2>
          <button type="button" class="icon-btn" @click="cerrarModal" aria-label="Cerrar">×</button>
        </div>

        <dl class="mb-5 grid grid-cols-2 gap-x-4 gap-y-3.5 text-sm">
          <div class="min-w-0">
            <dt class="text-slate-500">Cliente</dt>
            <dd class="break-words font-bold text-slate-800">{{ citaSeleccionada.cliente_nombre }}</dd>
          </div>
          <div class="min-w-0">
            <dt class="text-slate-500">Teléfono</dt>
            <dd class="break-words font-semibold">
              <a v-if="citaSeleccionada.cliente_telefono" :href="`tel:${citaSeleccionada.cliente_telefono}`" class="text-water-700">
                {{ citaSeleccionada.cliente_telefono }}
              </a>
              <span v-else>—</span>
            </dd>
          </div>
          <div>
            <dt class="text-slate-500">Fecha</dt>
            <dd class="font-semibold text-slate-800">{{ formatearFecha(citaSeleccionada.fecha) }}</dd>
          </div>
          <div>
            <dt class="text-slate-500">Hora</dt>
            <dd class="font-semibold text-slate-800">{{ citaSeleccionada.hora }}</dd>
          </div>
          <div>
            <dt class="text-slate-500">Estado</dt>
            <dd class="mt-0.5"><span :class="claseEstado(citaSeleccionada.estado)">{{ etiquetasEstado[citaSeleccionada.estado] || citaSeleccionada.estado }}</span></dd>
          </div>
        </dl>

        <p v-if="cargandoServicio" class="mb-4 text-sm text-slate-500">Consultando servicio ligado…</p>

        <div v-else-if="servicioDeCita" class="mb-4 rounded-2xl bg-mint-50 p-4 text-sm ring-1 ring-mint-600/20">
          <p class="mb-2 font-bold text-mint-800">Servicio ya registrado</p>
          <dl class="grid grid-cols-2 gap-2.5 text-mint-900">
            <div><dt class="text-mint-700">Vehículo</dt><dd class="font-semibold capitalize">{{ servicioDeCita.tipo_vehiculo }}</dd></div>
            <div><dt class="text-mint-700">Tipo de servicio</dt><dd class="font-semibold capitalize">{{ servicioDeCita.tipo_servicio }}</dd></div>
            <div><dt class="text-mint-700">Costo</dt><dd class="font-semibold">{{ dinero(servicioDeCita.costo) }}</dd></div>
            <div><dt class="text-mint-700">Realizado</dt><dd class="font-semibold">{{ formatearFechaHora(servicioDeCita.realizado_en) }}</dd></div>
          </dl>
        </div>

        <div v-else-if="citaSeleccionada.estado === 'cancelada'" class="mb-4 rounded-2xl bg-rose-50 p-4 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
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
          class="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl border-2 border-rose-200 bg-white px-4 text-base font-bold text-rose-600 transition active:scale-[0.99] hover:bg-rose-50"
          @click="cancelarCita"
        >
          Cancelar esta cita
        </button>
      </div>
    </div>
  </div>
</template>
