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

export type FileMeta = { id: string; name: string; eTag: string; lastModified: string; webUrl: string; path?: string };

async function g(url: string) {
  const r = await fetch(url.startsWith("http") ? url : `https://graph.microsoft.com/v1.0${url}`, {
    headers: { Authorization: `Bearer ${await token()}` }, cache: "no-store",
  });
  if (!r.ok) throw new Error(`Graph GET ${url} failed: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r;
}

const drives = new Map<string, string>();
/** Drive id for a site's library. No library = the default "Shared Documents" library. */
async function driveId(site: string, library?: string) {
  const key = `${site}|${library ?? ""}`;
  const hit = drives.get(key);
  if (hit) return hit;
  const s = await (await g(`/sites/${need("SP_HOSTNAME")}:${site}:?$select=id`)).json();
  let id: string;
  if (!library) id = (await (await g(`/sites/${s.id}/drive?$select=id`)).json()).id;
  else {
    const list = (await (await g(`/sites/${s.id}/drives?$select=id,name,webUrl`)).json()).value as { id: string; name: string; webUrl: string }[];
    const d = list.find((x) => x.name === library || decodeURIComponent(x.webUrl).endsWith(`/${library}`));
    if (!d) throw new Error(`Library "${library}" not found on ${site}`);
    id = d.id;
  }
  drives.set(key, id);
  return id;
}
const enc = (path: string) => path.split("/").map(encodeURIComponent).join("/");
const toMeta = (j: Record<string, string>): FileMeta => ({ id: j.id, name: j.name, eTag: j.eTag, lastModified: j.lastModifiedDateTime, webUrl: j.webUrl });

export async function fileMeta(site: string, path: string, library?: string): Promise<FileMeta> {
  const d = await driveId(site, library);
  return toMeta(await (await g(`/drives/${d}/root:${enc(path)}?$select=id,name,eTag,lastModifiedDateTime,webUrl`)).json());
}

export async function fileContent(site: string, path: string, library?: string): Promise<Buffer> {
  const d = await driveId(site, library);
  return Buffer.from(await (await g(`/drives/${d}/root:${enc(path)}:/content`)).arrayBuffer());
}

export async function itemContent(site: string, itemId: string, library?: string): Promise<Buffer> {
  const d = await driveId(site, library);
  return Buffer.from(await (await g(`/drives/${d}/items/${itemId}/content`)).arrayBuffer());
}

/** Every .xlsx file under a folder, recursively. */
export async function listWorkbooks(site: string, folder: string, library?: string): Promise<FileMeta[]> {
  const d = await driveId(site, library);
  const out: FileMeta[] = [];
  const walk = async (url: string, prefix: string) => {
    let next: string | null = url;
    while (next) {
      const j: { value: Record<string, unknown>[]; "@odata.nextLink"?: string } = await (await g(next)).json();
      for (const it of j.value) {
        const name = String(it.name);
        if (it.folder) await walk(`/drives/${d}/items/${it.id}/children?$select=id,name,eTag,lastModifiedDateTime,webUrl,folder,file&$top=200`, `${prefix}/${name}`);
        else if (/\.xlsx$/i.test(name)) out.push({ ...toMeta(it as Record<string, string>), path: `${prefix}/${name}` });
      }
      next = j["@odata.nextLink"] ?? null;
    }
  };
  await walk(`/drives/${d}/root:${enc(folder)}:/children?$select=id,name,eTag,lastModifiedDateTime,webUrl,folder,file&$top=200`, folder);
  return out;
}
