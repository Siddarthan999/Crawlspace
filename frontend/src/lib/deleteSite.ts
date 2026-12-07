import { api } from "../api";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Deletes a site and everything stored for it, after telling the user exactly what that includes.
 *  Resolves to true only if something was actually deleted. Broadcasts "crawlspace:changed" so every
 *  list on screen (sidebar, dashboard, domains) refreshes without waiting for its next poll. */
export async function confirmAndDeleteSite(host: string): Promise<boolean> {
  let lines: string[] = [];
  try {
    const f = await api.dashboard.footprint(host);
    if (f.crawls) lines.push(`• ${plural(f.crawls, "crawl")}, with all their pages, links and issues`);
    if (f.lighthouse) lines.push(`• ${plural(f.lighthouse, "Lighthouse audit")}`);
    if (f.outlinks) lines.push(`• ${plural(f.outlinks, "outgoing-link scan")}`);
    if (f.backlinks) lines.push(`• ${plural(f.backlinks, "backlink lookup")}`);
    if (f.schedules) lines.push(`• ${plural(f.schedules, "schedule")}`);
  } catch { /* fall through: still ask, just without the breakdown */ }
  const detail = lines.length ? `This permanently removes:\n${lines.join("\n")}` : "This removes the site and anything stored for it.";
  if (!window.confirm(`Delete ${host}?\n\n${detail}\n\nThis can't be undone.`)) return false;
  try {
    await api.dashboard.deleteSite(host);
  } catch (e: any) {
    window.alert(e?.message || "Couldn't delete the site.");
    return false;
  }
  window.dispatchEvent(new Event("crawlspace:changed"));
  return true;
}
