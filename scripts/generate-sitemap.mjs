import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const SITE_URL = "https://careauditusa.com";
const INCLUDE_FACILITIES = false; // AdSense approve hone ke baad isay true kar dena
const CHUNK_SIZE = 5000; // Har facility sitemap mein max URLs
const TODAY = new Date().toISOString().split("T")[0];

const PUBLIC_DIR = path.resolve("public");
const GUIDES_FILE = path.resolve("src/lib/guides-data.ts");

const STATE_CODES = [
  "al","ak","az","ar","ca","co","ct","de","dc","fl","ga","hi","id","il","in","ia",
  "ks","ky","la","me","md","ma","mi","mn","ms","mo","mt","ne","nv","nh","nj","nm",
  "ny","nc","nd","oh","ok","or","pa","ri","sc","sd","tn","tx","ut","vt","va","wa",
  "wv","wi","wy",
];

const STATIC_ROUTES = [
  "/",
  "/guides",
  "/npi-lookup",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
];

function getGuideSlugs() {
  if (!fs.existsSync(GUIDES_FILE)) return [];
  const content = fs.readFileSync(GUIDES_FILE, "utf8");
  const matches = [...content.matchAll(/slug:\s*["'`]([^"'`]+)["'`]/g)];
  return [...new Set(matches.map((m) => m[1]))];
}

function buildUrlSet(urls) {
  const items = urls
    .map(
      (u) => `  <url>
    <loc>${SITE_URL}${u.loc}</loc>
    <lastmod>${TODAY}</lastmod>
    <priority>${u.priority}</priority>
  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</urlset>
`;
}

function buildSitemapIndex(files) {
  const items = files
    .map(
      (f) => `  <sitemap>
    <loc>${SITE_URL}/${f}</loc>
    <lastmod>${TODAY}</lastmod>
  </sitemap>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</sitemapindex>
`;
}

async function fetchAllFacilitySlugs() {
  const url = process.env.VITE_SUPABASE_URL;
  const key =
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.warn("Supabase env vars nahi mile — facility sitemaps skip ho gayin.");
    return [];
  }

  const db = createClient(url, key);
  const slugs = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await db
      .from("facilities")
      .select("slug")
      .order("ccn", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;

    for (const row of data) {
      if (row.slug) slugs.push(row.slug);
    }

    if (data.length < pageSize) break;
    from += pageSize;
  }

  return slugs;
}

async function main() {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  // 1) Main + Guides + States sitemap
  const guideSlugs = getGuideSlugs();
  const mainUrls = [
    ...STATIC_ROUTES.map((loc) => ({ loc, priority: loc === "/" ? "1.0" : "0.7" })),
    ...guideSlugs.map((slug) => ({ loc: `/guides/${slug}`, priority: "0.9" })),
    ...STATE_CODES.map((code) => ({ loc: `/state/${code}`, priority: "0.8" })),
  ];

  const generatedFiles = ["sitemap-main.xml"];
  fs.writeFileSync(path.join(PUBLIC_DIR, "sitemap-main.xml"), buildUrlSet(mainUrls), "utf8");
  console.log(`sitemap-main.xml ready (${mainUrls.length} URLs)`);

  // 2) Facility sitemaps (optional toggle)
  if (INCLUDE_FACILITIES) {
    const slugs = await fetchAllFacilitySlugs();
    let part = 1;

    for (let i = 0; i < slugs.length; i += CHUNK_SIZE) {
      const chunk = slugs.slice(i, i + CHUNK_SIZE);
      const filename = `sitemap-facilities-${part}.xml`;
      const urls = chunk.map((slug) => ({ loc: `/facility/${slug}`, priority: "0.6" }));
      fs.writeFileSync(path.join(PUBLIC_DIR, filename), buildUrlSet(urls), "utf8");
      generatedFiles.push(filename);
      console.log(`${filename} ready (${chunk.length} URLs)`);
      part++;
    }
  }

  // 3) Master Sitemap Index
  fs.writeFileSync(
    path.join(PUBLIC_DIR, "sitemap.xml"),
    buildSitemapIndex(generatedFiles),
    "utf8",
  );
  console.log(`sitemap.xml index ready -> ${generatedFiles.join(", ")}`);
}

main().catch((err) => {
  console.error("Sitemap error:", err);
  process.exit(1);
});