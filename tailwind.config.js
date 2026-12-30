/** @type {import('tailwindcss').Config} */
// Paleta del proyecto:
//   primary #4944B8 (índigo) · water #00A9E9 (azul agua) · mint #55EEAE (menta)
//   aqua    #87F4E8 (aqua)    · mist  #D5F4F9 (niebla, fondos)
const primary = {
  50: '#EFEEFB', 100: '#DEDBF6', 200: '#B9B4E8', 300: '#8B85D6', 400: '#665FC4',
  500: '#4944B8', 600: '#3E39A5', 700: '#332E87', 800: '#292569', 900: '#1E1B4B', 950: '#14122E',
}
const water = {
  50: '#EFFAFF', 100: '#D5F4F9', 200: '#B8EEF9', 300: '#7AD8F5', 400: '#38C6F2',
  500: '#00A9E9', 600: '#0088BE', 700: '#006E9A', 800: '#005A7F', 900: '#004765',
}
const mint = {
  50: '#E9FFF4', 100: '#CFFCE6', 200: '#9FF7CE', 300: '#74F3BE', 400: '#55EEAE',
  500: '#2BD98C', 600: '#0DBF74', 700: '#06704F', 800: '#06543E', 900: '#053E2E',
}

export default {
  content: ['./index.html', './src/**/*.{vue,js}'],
  theme: {
    extend: {
      colors: {
        primary,
        water,
        mint,
        aqua: { light: '#C9FAF3', DEFAULT: '#87F4E8', dark: '#2AD4C2' },
        mist: { light: '#EFFBFD', DEFAULT: '#D5F4F9', dark: '#AEE6F1' },
        dusk: { DEFAULT: '#3d5a80', light: '#98c1d9', dark: '#293241' },
        powder: { DEFAULT: '#98c1d9' },
        cyan: { light: '#e0fbfc' },
        peach: { DEFAULT: '#ee6c4d' },
        jet: { DEFAULT: '#293241' },
        // Alias heredado: mapea las clases brand-* existentes a la nueva paleta.
        brand: {
          50: '#EFFBFD', 100: '#D5F4F9', 200: '#87F4E8', 300: '#7AD8F5', 400: '#00A9E9',
          500: '#0088BE', 600: '#4944B8', 700: '#3E39A5', 800: '#292569', 900: '#1E1B4B', 950: '#14122E',
        },
      },
      boxShadow: {
        card: '0 10px 30px -14px rgb(73 68 184 / 0.28)',
        sheet: '0 -12px 40px -12px rgb(30 27 75 / 0.35)',
      },
    },
  },
  plugins: [],
}
