// Claude's daily check: prints the same numbers as the founder's evening Telegram recap, plus the raw issues
// of the period (one line each) to dig into.
//   NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env.local scripts/daily-check.mts [hours=24]
import { buildDailyReport, dailyReportTelegram, dailyReportText } from "../src/lib/daily-report";
import { listIssuesSince } from "../src/lib/issues";

const hours = Number(process.argv[2] ?? 24);
const since = new Date(Date.now() - hours * 3600_000);
const report = await buildDailyReport(since);
if (process.argv.includes("--telegram")) console.log(dailyReportTelegram(report, "aperçu"));
else console.log(dailyReportText(report));
console.log("\nDÉTAIL DES PROBLÈMES");
for (const i of await listIssuesSince(since))
  console.log(
    [i.createdAt.slice(5, 16), i.area, i.code, i.device, i.country, i.lang, i.path, i.chatId?.slice(0, 8), i.session, i.message?.slice(0, 120), i.extra ? JSON.stringify(i.extra).slice(0, 160) : ""]
      .filter(Boolean)
      .join(" · "),
  );
