<script setup>
import { ref } from 'vue'
import { login } from './api'
import { setSession } from './auth'

const emit = defineEmits(['login'])

const usuario = ref('')
const password = ref('')
const error = ref('')
const cargando = ref(false)

async function submit() {
  error.value = ''
  cargando.value = true
  try {
    const data = await login(usuario.value.trim(), password.value)
    setSession(data.token, data.usuario)
    emit('login', data.usuario)
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-gradient-to-b from-azul-verdoso/5 via-azul-verdoso/10 to-white p-4">
    <div class="w-full max-w-sm">
      <div class="mb-6 text-center">
        
        <h1 class="text-2xl font-bold tracking-tight text-morado-profundo">CasaLog</h1>
        <p class="mt-1 text-sm text-morado-profundo/60">Inicia sesión para continuar</p>
      </div>

      <form class="card space-y-3.5" @submit.prevent="submit">
        <div v-if="error" class="rounded-xl bg-rosa-frambuesa/10 px-3.5 py-2.5 text-sm font-semibold text-rosa-frambuesa ring-1 ring-rosa-frambuesa/20">
          {{ error }}
        </div>

        <div>
          <label class="label" for="login-usuario">Usuario</label>
          <input
            id="login-usuario"
            v-model="usuario"
            class="input"
            type="text"
            autocomplete="username"
            required
            autofocus
          />
        </div>

        <div>
          <label class="label" for="login-password">Contraseña</label>
          <input
            id="login-password"
            v-model="password"
            class="input"
            type="password"
            autocomplete="current-password"
            required
          />
        </div>

        <button type="submit" class="btn-primary w-full" :disabled="cargando">
          {{ cargando ? 'Ingresando…' : 'Iniciar sesión' }}
        </button>
      </form>

      <p class="mt-4 text-center text-xs text-morado-profundo/40">¿Eres administrativo? Usa tu cuenta con rol de administrador para gestionar usuarios.</p>
    </div>
  </div>
</template>