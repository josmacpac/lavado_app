const TOKEN_KEY = 'lavado_token'
const USER_KEY = 'lavado_user'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function getUsuario() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null')
  } catch {
    return null
  }
}

export function setSession(token, usuario) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(usuario))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function esAdmin() {
  return getUsuario()?.rol === 'admin'
}

export function onUnauthorized(handler) {
  const fn = () => handler()
  window.addEventListener('lavado:unauthorized', fn)
  return () => window.removeEventListener('lavado:unauthorized', fn)
}