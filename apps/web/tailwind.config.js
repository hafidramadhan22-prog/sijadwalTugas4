/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "var(--color-primary)",
        "primary-hover": "var(--color-primary-hover)",
        "primary-soft": "var(--color-primary-soft)",
      },
      boxShadow: {
        soft: "0 12px 30px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};
