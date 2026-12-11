import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#13213C",
        slate2: "#4A5873",
        mist: "#EEF2F7",
        line: "#D7DFEA",
        radar: { DEFAULT: "#0E7C66", soft: "#E1F3EE", deep: "#09594A" },
        saffron: { DEFAULT: "#D9760F", soft: "#FCEBD6" },
        alert: { DEFAULT: "#B42318", soft: "#FDE8E6" },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
