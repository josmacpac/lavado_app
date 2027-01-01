/** @type {import('tailwindcss').Config} */
// Colores base en orden (cambia aquí para ajustar toda la aplicación):
//   color1 = #ef476fff (primero)
//   color2 = #ffd166ff (segundo)
//   color3 = #06d6a0ff (tercero)
//   color4 = #118ab2ff (cuarto)
//   color5 = #073b4cff (quinto)
const color1 = '#fc5434'
const color2 = '#680f38'
const color3 = '#5884a3'
const color4 = '#acb9d4'
const color5 = '#2c3e50'

// Alias semánticos por uso (apuntan a los colores base de arriba).
// Si cambias cualquier color1..color5, se actualiza automáticamente en toda la app.
const colorPrincipal = color1
const colorSecundario = color2
const colorAcento = color3
const colorDestacado = color4
const colorTextoOscuro = color5

export default {
  content: ['./index.html', './src/**/*.{vue,js}'],
  theme: {
    extend: {
      colors: {
        // Colores base en orden de inserción
        'color-1': color1,
        'color-2': color2,
        'color-3': color3,
        'color-4': color4,
        'color-5': color5,

        // Nombres originales (para que los componentes existentes cambien automáticamente)
        'azul-verdoso': color1,
        'azul-pizarra': color2,
        'rosa-malva': color3,
        'rosa-frambuesa': color4,
        'morado-profundo': color5,

        // Nombres de los colores agregados (mantenidos por referencia)
        'bubblegum-pink': color1,
        'golden-pollen': color2,
        'emerald': color3,
        'ocean-blue': color4,
        'dark-teal': color5,

        // Alias semánticos
        principal: colorPrincipal,
        secundario: colorSecundario,
        acento: colorAcento,
        destacado: colorDestacado,
        textoOscuro: colorTextoOscuro,
        // Soportes derivados (fondos sutiles, bordes, etc. con opacidad: bg-color-1/10)
      },
      boxShadow: {
        card: `0 10px 30px -14px rgb(${hexToRgb(colorPrincipal)} / 0.28)`,
        sheet: `0 -12px 40px -12px rgb(${hexToRgb(colorTextoOscuro)} / 0.35)`,
      },
    },
  },
  plugins: [],
}

// Helper: convierte #RRGGBB a "R, G, B" para usar con rgb(...) / opacidad en Tailwind
function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `${r} ${g} ${b}`
}
