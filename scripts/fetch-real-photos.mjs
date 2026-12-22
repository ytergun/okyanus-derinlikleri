import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('public/images');
const UA = 'AbisalKesifOceanApp/1.0 (https://github.com/abisal-kesif; educational oceanography)';

const REJECT_WORDS = [
  'drawing',
  'illustration',
  'lithograph',
  'engraving',
  '189',
  '188',
  '187',
  '190',
  'diagram',
  'map',
  'range',
  'stamp',
  'sketch',
  'svg',
  'chart',
  'skeleton',
  'jaw',
  'tooth',
  'teeth',
  'taxidermy',
  'preserved',
  'jar',
  'logo',
  'icon',
  'painting',
  'cartoon',
  'postcard',
  'newspaper',
];

const TARGETS = [
  {
    file: 'ocean-surface.jpg',
    exactFiles: [
      'File:Golden_Hour_(Unsplash).jpg',
      'File:Ocean_sunset_(Unsplash).jpg',
      'File:Atlantic_Ocean_Sunset_-_panoramio.jpg',
    ],
    queries: ['golden hour ocean sunset waves'],
  },
  {
    file: 'research-vessel.jpg',
    exactFiles: [
      'File:NOAA_R337_Okeanos_Explorer.jpg',
      'File:NOAA_Ship_Okeanos_Explorer_alongside_NOAA_photo.jpg',
    ],
    queries: ['NOAA Ship Okeanos Explorer underway ocean'],
  },
  {
    file: 'titanic.jpg',
    exactFiles: ['File:Titanic_wreck_bow.jpg'],
    queries: ['Titanic wreck bow NOAA'],
  },
  {
    file: 'sammy-b.jpg',
    exactFiles: [
      'File:The_bow_of_the_USS_Samuel_B._Roberts,_DE-413_lost_during_the_Battle_off_Samar,_1944.jpg',
      'File:Pilot_House_and_40mm_gun_mount_of_the_Samuel_B._Roberts_-_DE-413.jpg',
    ],
    queries: ['Samuel B. Roberts DE-413 wreck'],
  },
  {
    file: 'deep-sub.jpg',
    exactFiles: ['File:ROV_Hercules_2005.JPG'],
    queries: ['ROV Hercules NOAA underwater'],
  },
  {
    file: 'hydrothermal-vent.jpg',
    exactFiles: [
      'File:Blacksmoker_in_Atlantic_Ocean.jpg',
      'File:BlackSmoker.jpg',
    ],
    queries: ['black smoker hydrothermal vent NOAA'],
  },
  {
    file: 'tube-worms.jpg',
    exactFiles: ['File:Riftia_tube_worm_colony_Galapagos_2011.jpg'],
    queries: ['Riftia pachyptila hydrothermal vent'],
  },
  {
    file: 'sea-turtle.jpg',
    exactFiles: [
      'File:Green_sea_turtle_(Chelonia_mydas)_Moorea.jpg',
      'File:Hawaii_turtle_2.JPG',
    ],
    queries: ['Chelonia mydas underwater swimming'],
  },
  {
    file: 'dolphin-pod.jpg',
    exactFiles: [
      'File:Bottlenose_dolphin_mother_and_juvenile.jpg',
      'File:Common_Bottlenose_Dolphin_Mother_and_Baby.jpg',
    ],
    queries: ['Tursiops truncatus underwater'],
  },
  {
    file: 'tuna-school.jpg',
    exactFiles: [
      'File:Thunnus_orientalis_(Osaka_Kaiyukan_Aquarium).jpg',
      'File:Bluefin-big.jpg',
    ],
    queries: ['Thunnus thynnus aquarium underwater'],
  },
  {
    file: 'great-white.jpg',
    exactFiles: ['File:Guadalupe_Island_Great_White_Shark_Underwater.jpg'],
    queries: ['Carcharodon carcharias underwater'],
  },
  {
    file: 'manta-ray.jpg',
    exactFiles: [
      'File:Giant_Manta_(Manta_birostris)_(8503849820).jpg',
      'File:Giant_Manta_Profile_Palau_(12673176074).jpg',
      'File:Manta_ray.jpg',
    ],
    queries: ['Manta birostris underwater'],
  },
  {
    file: 'moon-jellyfish.jpg',
    exactFiles: [
      'File:Aurelia_aurita_(aka).jpg',
      'File:Moon_Jellies_(Aurelia_aurita)_(7153396279).jpg',
      'File:21_Underwater_world_-_jellyfish_in_Valencia_Aquarium,_Spain_-_moon_jellyfish_(Aurelia_aurita).jpg',
    ],
    queries: ['Aurelia aurita underwater'],
  },
  {
    file: 'lanternfish.jpg',
    exactFiles: ['File:Messina_Straits_Myctophum_punctatum.jpg'],
    queries: ['Myctophum punctatum', 'Myctophidae NOAA'],
  },
  {
    file: 'sperm-whale.jpg',
    exactFiles: [
      'File:Sperm_whale_mother_with_calf.jpg',
      'File:Sperm_whale..(Physeter_macrocephalus)_(8066509296).jpg',
    ],
    queries: ['Physeter macrocephalus underwater'],
  },
  {
    file: 'giant-squid.jpg',
    exactFiles: ['File:Expn3477.jpg'],
    queries: ['deep sea squid NOAA Okeanos'],
  },
  {
    file: 'vampire-squid.jpg',
    exactFiles: ['File:MBNMS_-_Juvenile_Vampire_Squid_(27667875204).jpg'],
    queries: ['Vampyroteuthis infernalis MBARI'],
  },
  {
    file: 'anglerfish.jpg',
    exactFiles: ['File:Chaunacops_coloratus_Okeanos.jpg', 'File:Sladenia_shaefersi_600.jpg'],
    queries: ['anglerfish NOAA Okeanos'],
  },
  {
    file: 'atolla-jelly.jpg',
    exactFiles: ['File:Atolla_wyvillei_(Operation_Deep_Scope_2004).jpg'],
    queries: ['Atolla wyvillei NOAA'],
  },
  {
    file: 'viperfish.jpg',
    exactFiles: ['File:NOAA_Ocean_Exploration_Viperfish_Chauliodus_danae.jpg'],
    queries: ['Chauliodus NOAA'],
  },
  {
    file: 'dumbo-octopus.jpg',
    exactFiles: ['File:Dumbo-hires.jpg', 'File:Dumbo-hires_(cropped).jpg'],
    queries: ['Grimpoteuthis NOAA'],
  },
  {
    file: 'gulper-eel.jpg',
    exactFiles: ['File:Fis00558_19156001964_o.jpg'],
    queries: ['Eurypharynx pelecanoides NOAA'],
  },
  {
    file: 'mariana-snailfish.jpg',
    exactFiles: ['File:GelatinousSeasnail.jpg', 'File:Purity_snailfish.jpg', 'File:Bassozetus.jpg'],
    queries: ['Liparidae NOAA'],
  },
  {
    file: 'giant-amphipod.jpg',
    exactFiles: ['File:Expl0397_-_Flickr_-_NOAA_Photo_Library.jpg'],
    queries: ['deep sea amphipod NOAA'],
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function isCleanPhoto(page, allowRelaxed = false) {
  const title = (page.title || '').toLowerCase();
  const info = page.imageinfo?.[0];
  if (!info) return false;
  if (info.mime !== 'image/jpeg') return false;
  if ((info.width || 0) < 480 || (info.height || 0) < 300) return false;
  if (!allowRelaxed) {
    for (const bad of REJECT_WORDS) {
      if (title.includes(bad)) return false;
    }
  }
  return true;
}

async function queryExactFiles(fileTitles) {
  if (!fileTitles.length) return null;
  const params = new URLSearchParams({
    action: 'query',
    titles: fileTitles.join('|'),
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '1280',
    format: 'json',
  });
  const data = await fetchJson(`https://commons.wikimedia.org/w/api.php?${params}`);
  const pages = Object.values(data.query?.pages || {});
  // Preserve preferred order from fileTitles
  for (const ft of fileTitles) {
    const norm = ft.replace(/_/g, ' ').toLowerCase();
    const match = pages.find((p) => (p.title || '').toLowerCase() === norm && p.missing === undefined);
    if (match && match.imageinfo?.[0]?.mime === 'image/jpeg') return match;
  }
  for (const p of pages) {
    if (p.missing === undefined && p.imageinfo?.[0]?.mime === 'image/jpeg') {
      return p;
    }
  }
  return null;
}

async function searchCommonsPhoto(query, allowRelaxed = false) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: '12',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '1280',
    format: 'json',
  });
  const data = await fetchJson(`https://commons.wikimedia.org/w/api.php?${params}`);
  const pages = Object.values(data.query?.pages || {});
  pages.sort((a, b) => (a.index || 0) - (b.index || 0));
  for (const p of pages) {
    if (isCleanPhoto(p, allowRelaxed)) return p;
  }
  return null;
}

async function downloadImage(url, destPath) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Image download HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000) throw new Error(`Downloaded image too small (${buf.length} bytes)`);
  await fs.writeFile(destPath, buf);
  return buf.length;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const manifest = [];

  for (const item of TARGETS) {
    let chosen = null;

    if (item.exactFiles.length > 0) {
      try {
        chosen = await queryExactFiles(item.exactFiles);
      } catch (err) {
        console.warn(`Exact lookup failed for ${item.file}:`, err.message);
      }
      await sleep(220);
    }

    if (!chosen) {
      for (const q of item.queries) {
        try {
          chosen = await searchCommonsPhoto(q, false);
          if (chosen) break;
        } catch (err) {
          console.warn(`Search failed for "${q}":`, err.message);
        }
        await sleep(220);
      }
    }

    if (!chosen) {
      for (const q of item.queries) {
        try {
          chosen = await searchCommonsPhoto(q, true);
          if (chosen) break;
        } catch (err) {
          console.warn(`Relaxed search failed for "${q}":`, err.message);
        }
        await sleep(220);
      }
    }

    if (!chosen) {
      console.error(`FAILED to find any photo for ${item.file}`);
      continue;
    }

    const info = chosen.imageinfo[0];
    const dlUrl = info.thumburl || info.url;
    const dest = path.join(OUT_DIR, item.file);
    const bytes = await downloadImage(dlUrl, dest);
    const authorRaw = info.extmetadata?.Artist?.value || info.extmetadata?.Credit?.value || 'Wikimedia Commons / NOAA';
    const credit = String(authorRaw).replace(/<[^>]+>/g, '').trim().slice(0, 90);

    console.log(`OK ${item.file} <- ${chosen.title} (${info.width}x${info.height}, ${Math.round(bytes / 1024)} KB)`);
    manifest.push({
      file: item.file,
      title: chosen.title,
      width: info.width,
      height: info.height,
      bytes,
      credit: credit || 'Wikimedia Commons',
      sourceUrl: info.descriptionurl || dlUrl,
    });
    await sleep(220);
  }

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`\nDone! Saved ${manifest.length}/${TARGETS.length} real documentary photographs.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
