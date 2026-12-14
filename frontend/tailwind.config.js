/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        civic: {
          navy: "#0F294A",
          "navy-light": "#1B3D6D",
          blue: "#1D4ED8",
          "blue-soft": "#EFF6FF",
          green: "#15803D",
          "green-soft": "#ECFDF5",
          slate: "#475569",
          border: "#E2E8F0",
          surface: "#F8FAFC",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(15, 41, 74, 0.06), 0 1px 2px -1px rgba(15, 41, 74, 0.04)",
        elevated: "0 10px 25px -5px rgba(15, 41, 74, 0.08), 0 4px 10px -4px rgba(15, 41, 74, 0.04)",
      },
    },
  },
  plugins: [],
};
