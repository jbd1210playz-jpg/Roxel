/** @type {import('tailwindcss').Config} */
// The grays and the accent every page is built from. Buttons use "emerald" 500 and 600, which is Roxel's blue.
module.exports = {
  content: ["./pages/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        gray: { 100: "#f7f7f8", 200: "#e6e7ea", 300: "#d5d7dd", 400: "#bcbec8", 500: "#4b4f5c", 600: "#363a46", 700: "#32353f", 800: "#272930", 900: "#191a1f" },
        neutral: { 300: "#d5d7dd", 400: "#bcbec8", 500: "#4b4f5c", 600: "#363a46", 700: "#272930", 800: "#1f2128", 900: "#191a1f" },
        emerald: { 400: "#39c582", 500: "#335fff", 600: "#335fff" },
      },
    },
  },
  plugins: [],
};
