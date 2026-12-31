// Generates dist/sitemap.xml after the production build. Always includes
// the static public routes; if VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY are
// set in the build environment, also fetches published, non-archived
// equipment slugs and adds one <url> per listing. If no Supabase project
// is connected (e.g. this sandbox, or a build run before one is wired up),
// it skips that part and still writes a valid sitemap with just the
// static routes — it never fails the build over a missing backend.
import { writeFileSync } from "node:fs";

const SITE_URL = "https://www.santracforklift.com";

const staticRoutes = ["/", "/equipment", "/services", "/about", "/request-quote", "/contact"];

async function fetchPublishedEquipmentSlugs() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.log("[sitemap] VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY not set - skipping equipment URLs.");
    return [];
  }

  try {
    const response = await fetch(
      `${url}/rest/v1/equipment?select=slug,updated_at&published=eq.true&status=neq.archived`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!response.ok) {
      console.warn(`[sitemap] Supabase request failed (${response.status}) - skipping equipment URLs.`);
      return [];
    }
    const rows = await response.json();
    return rows.map((row) => ({ path: `/equipment/${row.slug}`, lastmod: row.updated_at }));
  } catch (err) {
    console.warn("[sitemap] Could not reach Supabase - skipping equipment URLs.", err.message);
    return [];
  }
}

function buildXml(urls) {
  const entries = urls
    .map(
      ({ path, lastmod }) => `  <url>
    <loc>${SITE_URL}${path}</loc>${lastmod ? `\n    <lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ""}
  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

const equipmentUrls = await fetchPublishedEquipmentSlugs();
const allUrls = [...staticRoutes.map((path) => ({ path })), ...equipmentUrls];
writeFileSync("dist/sitemap.xml", buildXml(allUrls));
console.log(`[sitemap] Wrote dist/sitemap.xml with ${allUrls.length} URLs (${equipmentUrls.length} equipment).`);
