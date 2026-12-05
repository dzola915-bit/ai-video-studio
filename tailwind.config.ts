import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#07070c", 900: "#0c0c14", 800: "#13131f", 700: "#1c1c2b", 600: "#2a2a3d" },
        brand: { 400: "#a78bfa", 500: "#8b5cf6", 600: "#7c3aed" },
        accent: { 400: "#22d3ee", 500: "#06b6d4" },
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
} satisfies Config;
