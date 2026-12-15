/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        aubergine: "#2E1A47",
        bougainvillea: "#D6336C",
        saffron: "#F2A93B",
        ivory: "#FFF8F0",
        blush: "#F7E1E7",
        lavender: "#CFC3EE",
        ink: "#1E1B26",
        rose: "#B3203F",
      },
      fontFamily: {
        display: ['"Playfair Display"', "Georgia", "serif"],
        sans: ['"DM Sans"', "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "20px",
      },
    },
  },
  plugins: [],
};
