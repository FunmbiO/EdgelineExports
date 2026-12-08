import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    screens: {
      xs: "375px",
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        edgeline: {
          red: "#c41e2a",
          "red-dark": "#9c1620",
        },
        // Theme-aware tokens — these flip between light and dark mode via
        // CSS variables (see globals.css). Use these (not the literal
        // edgeline-red above) for any background/text pairing that should
        // respond to the light/dark toggle. The literal brand red stays
        // fixed on purpose for fills such as the primary button.
        surface: "var(--surface)",
        "surface-foreground": "var(--surface-foreground)",
        muted: "var(--muted)",
        "muted-foreground": "var(--muted-foreground)",
        card: "var(--card)",
        "card-foreground": "var(--card-foreground)",
        "theme-border": "var(--theme-border)",
        // Public site palette (see globals.css). ink = primary text,
        // ink-soft = body copy, ink-muted = labels and captions,
        // paper = alternate bands, line = hairline rules.
        ink: "var(--surface-foreground)",
        "ink-soft": "var(--ink-soft)",
        "ink-muted": "var(--ink-muted)",
        paper: "var(--muted)",
        line: "var(--theme-border)",
        placeholder: "var(--placeholder)",
      },
      fontFamily: {
        // Public site: Newsreader for headlines, names, prices and figures;
        // Hanken Grotesk for everything else.
        serif: ["var(--font-newsreader)", "Georgia", "Times New Roman", "serif"],
        sans: ["var(--font-hanken-grotesk)", "Helvetica Neue", "Arial", "sans-serif"],
        // Admin dashboard only.
        body: ["var(--font-plus-jakarta-sans)", "sans-serif"],
        // Decorative brush accent only — never body copy or anything that
        // needs to stay legible small.
        accent: ["var(--font-rock-salt)", "cursive"],
      },
      spacing: {
        18: "4.5rem",
        22: "5.5rem",
        30: "7.5rem",
      },
      // In-between steps for the admin's quiet surfaces and borders.
      opacity: {
        3: "0.03",
        8: "0.08",
        12: "0.12",
      },
    },
  },
  plugins: [],
};
export default config;
