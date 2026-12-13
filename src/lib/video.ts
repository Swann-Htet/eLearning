/** Validate and normalize YouTube / Google Drive links into embed URLs. */
export function normalizeVideo(
  input: string,
): { kind: "youtube" | "gdrive"; url: string } | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");

  let yt: string | null = null;
  if (host === "youtu.be") yt = u.pathname.slice(1);
  else if (host === "youtube.com" || host === "m.youtube.com") {
    if (u.pathname === "/watch") yt = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]+)/);
      if (m) yt = m[2];
    }
  }
  if (yt && /^[\w-]{11}$/.test(yt)) {
    return { kind: "youtube", url: `https://www.youtube.com/embed/${yt}` };
  }

  const drive = driveEmbed(u);
  if (drive) return { kind: "gdrive", url: drive };
  return null;
}

/** Google Drive file / Docs links -> the embeddable `/preview` form. */
function driveEmbed(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, "");
  const rk = u.searchParams.get("resourcekey");
  const suffix = rk ? `?resourcekey=${encodeURIComponent(rk)}` : "";
  if (host === "drive.google.com") {
    const m = u.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]+)/);
    const id = m?.[1] ?? u.searchParams.get("id");
    if (id && /^[\w-]+$/.test(id)) return `https://drive.google.com/file/d/${id}/preview${suffix}`;
  }
  if (host === "docs.google.com") {
    const m = u.pathname.match(/^\/(presentation|document|spreadsheets)\/(?:u\/\d+\/)?d\/([\w-]+)/);
    if (m) return `https://docs.google.com/${m[1]}/d/${m[2]}/preview${suffix}`;
  }
  return null;
}

/**
 * Normalize a PDF / slides link. Google Drive "view" links cannot be framed,
 * so they are converted to `/preview`. Direct https PDF URLs pass through.
 */
export function normalizePdf(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  return driveEmbed(u) ?? u.toString();
}

/** Link for "Open in new tab" (Drive preview -> view page). */
export function openLink(embedUrl: string): string {
  return embedUrl.replace(/\/preview(\?|$)/, "/view$1");
}
