/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./app/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        cream: "#FBF9F5",     // replace with your colors.cream
        light: "#FFFFFF",     // replace with your colors.light
        dark: "#1C242B",      // replace with your colors.dark
        teal: "#0D9488",      // replace with your colors.teal
        paleTeal: "#E6F4F1",  // replace with your colors.paleTeal
        accent: "#F97316",    // replace with your colors.accent
        muted: "#6B7280",     // replace with your colors.muted
        border: "#E5E7EB",    // replace with your colors.border
      },
    },
  },
  plugins: [],
};