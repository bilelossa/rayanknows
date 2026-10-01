import { ImageResponse } from "next/og";
import { dataUri, ogFonts } from "@/lib/og";

export const alt = "Rayan a lu votre conversation WhatsApp. Il sait.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Preview shown when rayanknows.com is shared (WhatsApp, Instagram, iMessage…)
export default async function Image() {
  const hero = await dataUri("og-hero.png");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", padding: "60px 70px", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontFamily: "Inter", fontSize: 26, color: "#ff5a1f", letterSpacing: 4 }}>RAYAN KNOWS</div>
          <div style={{ fontFamily: "Garamond", fontSize: 96, lineHeight: 1.0, color: "#111111", marginTop: 26 }}>Rayan a lu</div>
          <div style={{ fontFamily: "Garamond", fontSize: 96, lineHeight: 1.0, color: "#111111" }}>votre conv.</div>
          <div style={{ fontFamily: "Garamond", fontSize: 96, lineHeight: 1.0, color: "#111111" }}>Il sait.</div>
          <div style={{ fontFamily: "Inter", fontSize: 28, color: "#6b6b6b", marginTop: 34 }}>Envoie ton export WhatsApp. Il te dit tout.</div>
        </div>
        <img src={hero} width={470} height={470} alt="" style={{ objectFit: "contain" }} />
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
