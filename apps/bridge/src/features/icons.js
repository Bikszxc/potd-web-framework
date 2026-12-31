// Finds a PNG for an item icon: installed Workshop mods first, then the PZ Wiki.
import fs from 'node:fs';
import path from 'node:path';
import { isSafeName } from '../lib/safe.js';

const WIKI_API = 'https://pzwiki.net/w/api.php';
const HEADERS = { 'User-Agent': 'potd-web-framework-bridge/1.0' };

const subfolders = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).map((entry) => path.join(dir, entry.name));

// <workshop>/<workshop id>/mods/<mod>/media/textures/Item_<icon>.png
export function findIconInWorkshop(workshopDir, iconName) {
  if (!workshopDir || !isSafeName(iconName)) return null;
  try {
    for (const item of subfolders(workshopDir)) {
      const mods = path.join(item, 'mods');
      if (!fs.existsSync(mods)) continue;
      for (const mod of subfolders(mods)) {
        const icon = path.join(mod, 'media', 'textures', `Item_${iconName}.png`);
        if (fs.existsSync(icon)) return fs.readFileSync(icon);
      }
    }
  } catch (err) {
    console.error(`[ITEM-LOOKUP] Workshop search failed: ${err.message}`);
  }
  return null;
}

// Prefers a file named after the icon: "Wire" matches "Wire Model.png" before "Aitor Wire.png".
export function pickWikiFile(titles, iconName) {
  const name = iconName.toLowerCase();
  for (const prefix of [`item_${name}`, name]) {
    const match = titles.find((title) => title.replace(/^File:/i, '').toLowerCase().startsWith(prefix));
    if (match) return match;
  }
  return titles[0] ?? null;
}

export async function fetchIconFromWiki(iconName) {
  try {
    const query = async (params) => {
      const res = await fetch(`${WIKI_API}?${new URLSearchParams({ action: 'query', format: 'json', ...params })}`, { headers: HEADERS });
      return res.json();
    };
    const search = await query({ list: 'search', srnamespace: 6, srsearch: iconName, srlimit: 5 });
    const title = pickWikiFile((search?.query?.search ?? []).map((r) => r.title), iconName);
    if (!title) return null;

    const info = await query({ titles: title, prop: 'imageinfo', iiprop: 'url' });
    const url = Object.values(info?.query?.pages ?? {})[0]?.imageinfo?.[0]?.url;
    if (!url) return null;

    const image = await fetch(url, { headers: HEADERS });
    return image.ok ? Buffer.from(await image.arrayBuffer()) : null;
  } catch (err) {
    console.error(`[ITEM-LOOKUP] Wiki lookup failed: ${err.message}`);
    return null;
  }
}
