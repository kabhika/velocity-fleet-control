// Microsoft Graph, app only (client credentials). Needs an Entra app registration in
// Velocity's tenant with Sites.Selected granted read on the one SharePoint site.
import "server-only";

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

async function token() {
  const body = new URLSearchParams({
    client_id: need("MS_CLIENT_ID"),
    client_secret: need("MS_CLIENT_SECRET"),
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });
  const r = await fetch(`https://login.microsoftonline.com/${need("MS_TENANT_ID")}/oauth2/v2.0/token`, {
    method: "POST", body, cache: "no-store",
  });
  if (!r.ok) throw new Error(`Graph token failed: ${r.status} ${await r.text()}`);
  return (await r.json()).access_token as string;
}

export type WorkbookMeta = { id: string; name: string; eTag: string; lastModified: string; webUrl: string };

/**
 * SP_HOSTNAME e.g. velocitytransport.sharepoint.com
 * SP_SITE_PATH e.g. /sites/Fleet
 * SP_FILE_PATH path inside the site's default Documents library, e.g. /Maintenance/Velocity_Fleet_Maintenance_Management_Updated.xlsx
 */
export async function fetchWorkbook(opts: { ifNotETag?: string | null } = {}) {
  const t = await token();
  const h = { Authorization: `Bearer ${t}` };
  const site = `${need("SP_HOSTNAME")}:${need("SP_SITE_PATH")}:`;
  const path = need("SP_FILE_PATH").split("/").map(encodeURIComponent).join("/");
  const base = `https://graph.microsoft.com/v1.0/sites/${site}/drive/root:${path}`;

  const m = await fetch(`${base}?$select=id,name,eTag,lastModifiedDateTime,webUrl`, { headers: h, cache: "no-store" });
  if (!m.ok) throw new Error(`Workbook lookup failed: ${m.status} ${await m.text()}`);
  const j = await m.json();
  const meta: WorkbookMeta = { id: j.id, name: j.name, eTag: j.eTag, lastModified: j.lastModifiedDateTime, webUrl: j.webUrl };
  if (opts.ifNotETag && opts.ifNotETag === meta.eTag) return { meta, buffer: null };

  const f = await fetch(`${base}:/content`, { headers: h, cache: "no-store" });
  if (!f.ok) throw new Error(`Workbook download failed: ${f.status}`);
  return { meta, buffer: Buffer.from(await f.arrayBuffer()) };
}
