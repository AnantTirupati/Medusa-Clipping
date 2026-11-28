import Image from "next/image";

// Medusa Clip logo (owner's pixel art, in web/public/logo.png).
// Keeps the `size` API so call sites (nav, sidebar, login) don't change.
export function MedusaLogo({ size = 32 }: { size?: number }) {
  return (
    <Image
      src="/logo.png"
      alt="Medusa Clip"
      width={size}
      height={size}
      priority
      style={{ imageRendering: "pixelated", display: "block" }}
    />
  );
}
