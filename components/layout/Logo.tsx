import Image from "next/image";

const SOURCES = {
  // White text/icon — for dark surfaces (nav, footer, admin).
  dark: "/logo-dark-bg.png",
  // Original black text/icon — for light surfaces (email templates, print).
  light: "/logo.png",
};

interface LogoProps {
  variant?: keyof typeof SOURCES;
  className?: string;
  priority?: boolean;
  /** Rendered width hint so the browser fetches a small variant (the file is 706px wide). */
  sizes?: string;
}

// Logos render at most ~64px tall → ~120px wide.
export default function Logo({ variant = "dark", className = "h-9 w-auto", priority, sizes = "128px" }: LogoProps) {
  return (
    <Image
      src={SOURCES[variant]}
      alt="Edgeline Exports"
      width={706}
      height={376}
      priority={priority}
      sizes={sizes}
      className={className}
    />
  );
}
