import { ImageResponse } from "next/og";
import { messages } from "@/i18n";
import { dataUri, ogFonts } from "@/lib/og";

export const alt = "Rayan Knows";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Preview shown when rayanknows.com is shared (WhatsApp, Instagram, iMessage…)
export default async function Image({ params }: { params: Promise<{ lang: string }> }) {
  const t = messages((await params).lang).og;
  const hero = await dataUri("og-hero.png");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", padding: "60px 70px", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontFamily: "Inter", fontSize: 26, color: "#ff5a1f", letterSpacing: 4 }}>RAYAN KNOWS</div>
          {t.lines.map((line, i) => (
            <div key={i} style={{ fontFamily: "Garamond", fontSize: 88, lineHeight: 1.02, color: "#111111", marginTop: i ? 0 : 26 }}>
              {line}
            </div>
          ))}
          <div style={{ fontFamily: "Inter", fontSize: 28, color: "#6b6b6b", marginTop: 34 }}>{t.sub}</div>
        </div>
        <img src={hero} width={470} height={470} alt="" style={{ objectFit: "contain" }} />
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
