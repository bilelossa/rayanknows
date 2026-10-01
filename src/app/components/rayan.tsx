import Image from "next/image";

export function RayanAvatar({ size = 56 }: { size?: number }) {
  return (
    <Image
      src="/rayan/avatar.webp"
      alt="Rayan"
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  );
}

export const RAYAN_TAGLINE = "Il a tout lu. Il a un avis sur tout. Et il te le dit en face, avec amour.";
