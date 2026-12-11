// Microsoft Graph, app only (client credentials), READ ONLY.
// The Entra app gets Sites.Selected with the "read" role on the listed sites, so it cannot write.
// Only GET requests are made: item metadata and file content. Neither creates a version.
import "server-only";

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

let cached: { token: string; exp: number } | null = null;
async function token() {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const body = new URLSearchParams({
    client_id: need("MS_CLIENT_ID"), client_secret: need("MS_CLIENT_SECRET"),
    scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials",
  });
  const r = await fetch(`https://login.microsoftonline.com/${need("MS_TENANT_ID")}/oauth2/v2.0/token`, { method: "POST", body, cache: "no-store" });
  if (!r.ok) throw new Error(`Graph token failed: ${r.status} ${await r.text()}`);
  const j = await r.json();
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

export type FileMeta = { id: string; name: string; eTag: string; lastModified: string; webUrl: string };

function itemUrl(site: string, path: string) {
  const enc = path.split("/").map(encodeURIComponent).join("/");
  return `https://graph.microsoft.com/v1.0/sites/${need("SP_HOSTNAME")}:${site}:/drive/root:${enc}`;
}

export async function fileMeta(site: string, path: string): Promise<FileMeta> {
  const r = await fetch(`${itemUrl(site, path)}?$select=id,name,eTag,lastModifiedDateTime,webUrl`, {
    headers: { Authorization: `Bearer ${await token()}` }, cache: "no-store",
  });
  if (!r.ok) throw new Error(`Lookup failed for ${path}: ${r.status} ${await r.text()}`);
  const j = await r.json();
  return { id: j.id, name: j.name, eTag: j.eTag, lastModified: j.lastModifiedDateTime, webUrl: j.webUrl };
}

export async function fileContent(site: string, path: string): Promise<Buffer> {
  const r = await fetch(`${itemUrl(site, path)}:/content`, { headers: { Authorization: `Bearer ${await token()}` }, cache: "no-store" });
  if (!r.ok) throw new Error(`Download failed for ${path}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
