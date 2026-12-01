import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { neonObjectUrl, neonStorageReady, NEON_BUCKET } from "@/lib/storage";

const REPO = "anishsingh1250/Studdy";
/** Installers uploaded to our own storage, so downloads work even when GitHub's Mac builders are busy. */
const OBJECTS: Record<string, string> = { mac: "downloads/Studdy-mac-arm64.dmg", windows: "downloads/Studdy-Setup.exe" };
const PATTERN: Record<string, RegExp> = { mac: /arm64\.dmg$/i, windows: /\.exe$/i };

async function fromStorage(platform: string) {
  if (!neonStorageReady()) return null;
  try {
    const s3 = new S3Client({ forcePathStyle: true });
    await s3.send(new HeadObjectCommand({ Bucket: NEON_BUCKET, Key: OBJECTS[platform] }));
    return await neonObjectUrl(OBJECTS[platform], 3600);
  } catch {
    return null;
  }
}

async function fromGitHub(platform: string) {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=10`, { next: { revalidate: 600 } });
    if (!res.ok) return null;
    const releases = (await res.json()) as { draft: boolean; assets: { name: string; browser_download_url: string }[] }[];
    for (const r of releases) {
      if (r.draft) continue;
      const a = r.assets.find((x) => PATTERN[platform].test(x.name));
      if (a) return a.browser_download_url;
    }
  } catch {
    /* fall through */
  }
  return null;
}

/** /download/mac and /download/windows: always the newest installer. */
export async function GET(req: Request, ctx: { params: Promise<{ platform: string }> }) {
  const { platform } = await ctx.params;
  if (!OBJECTS[platform]) return new Response("Choose mac or windows", { status: 404 });
  const url = (await fromStorage(platform)) ?? (await fromGitHub(platform)) ?? `https://github.com/${REPO}/releases`;
  return Response.redirect(url, 302);
}
