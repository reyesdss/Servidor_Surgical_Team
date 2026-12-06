/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slateBg: "#13171E",
        slateSurface: "#1E242E",
        slateCard: "#262D3A",
        imss: "#006B54",
        imssBright: "#0A876C",
        gold: "#C99F61",
        crimson: "#9E1F3B",
      },
    },
  },
  plugins: [],
};
