/** @type {import('tailwindcss').Config} */
// Paleta del proyecto (única fuente de verdad para los colores):
//   azul-verdoso  #7AACB3 · Color principal
//   azul-pizarra  #4D6E81 · Elementos secundarios
//   rosa-malva    #CF8DA8 · Acentos y selección
//   rosa-frambuesa #AA5376 · Acciones destacadas
//   morado-profundo #3B3758 · Texto y navegación oscura
const azulVerdoso = '#7AACB3'
const azulPizarra = '#4D6E81'
const rosaMalva = '#CF8DA8'
const rosaFrambuesa = '#AA5376'
const moradoProfundo = '#3B3758'

export default {
  content: ['./index.html', './src/**/*.{vue,js}'],
  theme: {
    extend: {
      colors: {
        'azul-verdoso': azulVerdoso,
        'azul-pizarra': azulPizarra,
        'rosa-malva': rosaMalva,
        'rosa-frambuesa': rosaFrambuesa,
        'morado-profundo': moradoProfundo,
        // Alias semánticos por uso (fácil de cambiar en un solo lugar)
        principal: azulVerdoso,
        secundario: azulPizarra,
        acento: rosaMalva,
        destacado: rosaFrambuesa,
        textoOscuro: moradoProfundo,
        // Soportes derivados (fondos sutiles, bordes, etc. se logran con opacidad en Tailwind, ej. bg-azul-verdoso/10)
      },
      boxShadow: {
        card: `0 10px 30px -14px rgb(${hexToRgb(azulVerdoso)} / 0.28)`,
        sheet: `0 -12px 40px -12px rgb(${hexToRgb(moradoProfundo)} / 0.35)`,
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
