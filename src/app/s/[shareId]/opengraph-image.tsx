import { ImageResponse } from "next/og";
import { dataUri, ogFonts } from "@/lib/og";
import { splitReport } from "@/lib/report-format";
import { getRecordByShareId } from "@/lib/store";

export const alt = "Ce que Rayan pense de nous";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Preview of a shared report: its title and names, never its content
export default async function Image({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  const record = await getRecordByShareId(shareId);
  const title = record?.report ? splitReport(record.report).title : "Ce que Rayan pense de nous";
  const names = record ? Object.keys(record.participants).slice(0, 3).join(" & ") : "";
  const avatar = await dataUri("rayan.png");
  const short = title.length > 90 ? `${title.slice(0, 88)}…` : title;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#111111", padding: "64px 72px", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Inter", fontSize: 24, color: "#ff5a1f", letterSpacing: 5 }}>RAYAN · RAPPORT</div>
          <div style={{ fontFamily: "Garamond", fontSize: short.length > 50 ? 70 : 84, lineHeight: 1.05, color: "#ffffff", marginTop: 28 }}>{short}</div>
          {names && <div style={{ fontFamily: "Inter", fontSize: 28, color: "#bdbdbd", marginTop: 26 }}>{names}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          <img src={avatar} width={84} height={84} alt="" style={{ borderRadius: 42 }} />
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 22 }}>
            <div style={{ fontFamily: "Inter", fontSize: 28, color: "#ffffff" }}>Rayan a lu notre conversation.</div>
            <div style={{ fontFamily: "Inter", fontSize: 24, color: "#9a9a9a", marginTop: 4 }}>Et toi, qu&apos;est-ce qu&apos;il dirait de la tienne ? · rayanknows.com</div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
