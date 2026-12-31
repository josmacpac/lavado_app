<script setup>
import { onMounted, ref } from 'vue'
import { crearUsuario, obtenerUsuarios } from './api'

const usuarios = ref([])
const cargando = ref(false)
const error = ref('')
const mensaje = ref('')
const guardando = ref(false)

const form = ref({ usuario: '', password: '', rol: 'employee' })

async function cargar() {
  cargando.value = true
  error.value = ''
  try {
    usuarios.value = await obtenerUsuarios()
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

onMounted(cargar)

async function crear() {
  error.value = ''
  mensaje.value = ''
  guardando.value = true
  try {
    await crearUsuario({
      usuario: form.value.usuario.trim(),
      password: form.value.password,
      rol: form.value.rol,
    })
    form.value = { usuario: '', password: '', rol: 'employee' }
    await cargar()
    mensaje.value = 'Usuario creado.'
  } catch (e) {
    error.value = e.message
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <section class="card p-0 overflow-hidden">
    <div class="flex items-center justify-between gap-3 border-b border-azul-verdoso/20 px-4 py-3.5 sm:px-5">
      <h2 class="flex items-center gap-2 text-lg font-bold text-morado-profundo">
        <span class="size-2.5 shrink-0 rounded-full bg-azul-verdoso" aria-hidden="true"></span>Usuarios ({{ usuarios.length }})
      </h2>
      <button type="button" class="btn-secondary min-h-11 px-4 text-sm" :disabled="cargando" @click="cargar">
        {{ cargando ? 'Cargando…' : 'Actualizar' }}
      </button>
    </div>

    <div class="space-y-4 px-4 py-4 sm:px-5">
      <div v-if="error" class="rounded-xl bg-rosa-frambuesa/10 px-3.5 py-2.5 text-sm font-semibold text-rosa-frambuesa ring-1 ring-rosa-frambuesa/20">
        {{ error }}
      </div>
      <div v-else-if="mensaje" class="rounded-xl bg-azul-verdoso/10 px-3.5 py-2.5 text-sm font-semibold text-azul-verdoso ring-1 ring-azul-verdoso/20">
        {{ mensaje }}
      </div>

      <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="crear">
        <div>
          <label class="label" for="nuevo-usuario">Usuario</label>
          <input id="nuevo-usuario" v-model="form.usuario" class="input" type="text" autocomplete="username" required />
        </div>
        <div>
          <label class="label" for="nuevo-password">Contraseña (mín. 8)</label>
          <input id="nuevo-password" v-model="form.password" class="input" type="password" autocomplete="new-password" required />
        </div>
        <div class="sm:col-span-2">
          <label class="label" for="nuevo-rol">Rol</label>
          <select id="nuevo-rol" v-model="form.rol" class="input">
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div class="sm:col-span-2 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button type="submit" class="btn-primary" :disabled="guardando">
            {{ guardando ? 'Creando…' : 'Crear usuario' }}
          </button>
        </div>
      </form>

      <p v-if="cargando" class="py-6 text-center text-sm text-morado-profundo/60">Cargando usuarios…</p>
      <div v-else-if="!usuarios.length" class="py-6 text-center text-sm text-morado-profundo/60">No hay usuarios.</div>
      <ul v-else class="divide-y divide-azul-verdoso/20">
        <li v-for="u in usuarios" :key="u.id" class="flex items-center justify-between gap-3 py-3">
          <div class="min-w-0">
            <p class="font-bold text-morado-profundo">{{ u.usuario }}</p>
            <p class="text-xs text-morado-profundo/60">{{ u.creado_en ? new Date(u.creado_en).toLocaleString('es-MX') : '' }}</p>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <span :class="u.rol === 'admin' ? 'bg-rosa-frambuesa/10 text-rosa-frambuesa' : 'bg-azul-verdoso/10 text-azul-verdoso'" class="rounded-full px-2.5 py-1 text-[11px] font-bold">
              {{ u.rol === 'admin' ? 'Admin' : 'Employee' }}
            </span>
            <span :class="u.activo ? 'bg-azul-verdoso/10 text-azul-verdoso' : 'bg-rosa-frambuesa/10 text-rosa-frambuesa'" class="rounded-full px-2.5 py-1 text-[11px] font-bold">
              {{ u.activo ? 'Activo' : 'Desactivado' }}
            </span>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>