export type ZoneId =
  | 'surface'
  | 'epipelagic'
  | 'mesopelagic'
  | 'bathypelagic'
  | 'abyssopelagic'
  | 'hadal';

export interface OceanZone {
  id: ZoneId;
  indexLabel: string;
  name: string;
  scientificName: string;
  titleTop: string;
  titleBottom: string;
  depthStart: number;
  depthEnd: number;
  depthRangeLabel: string;
  lightSummary: string;
  tempSummary: string;
  pressureSummary: string;
  description: string;
  highlights: string[];
  accentColor: string;
  scrollAnchor: number;
}

export interface CreatureInfo {
  kind?: 'creature';
  id: string;
  name: string;
  latinName: string;
  zoneId: Exclude<ZoneId, 'surface'>;
  depthMeters: number;
  depthRangeText: string;
  maxLength: string;
  diet: string;
  adaptation: string;
  bioluminescent: boolean;
  facts: string[];
  modelKey: string;
  imageUrl: string;
  photoCredit: string;
  worldX: number;
  worldZ: number;
  scale: number;
  facingDir: 1 | -1;
}

export interface LandmarkInfo {
  kind: 'landmark';
  id: string;
  name: string;
  subtitle: string;
  zoneId: Exclude<ZoneId, 'surface'>;
  depthMeters: number;
  depthRangeText: string;
  yearOrStat: string;
  location: string;
  condition: string;
  description: string;
  facts: string[];
  modelKey: string;
  imageUrl: string;
  photoCredit: string;
  worldX: number;
  worldZ: number;
  scale: number;
}

export type InspectableItem = CreatureInfo | LandmarkInfo;

export interface TelemetrySnapshot {
  depthMeters: number;
  pressureAtm: number;
  tempC: number;
  lightPct: number;
  zone: OceanZone;
}

export const TOTAL_SCROLL_HEIGHT = 18000;
export const MAX_OCEAN_DEPTH = 10935;

interface DepthKnot {
  t: number;
  depth: number;
  worldY: number;
}

const KNOTS: DepthKnot[] = [
  { t: 0.0, depth: -40, worldY: 5.2 },
  { t: 0.14, depth: 0, worldY: 0 },
  { t: 0.34, depth: 200, worldY: -85 },
  { t: 0.54, depth: 1000, worldY: -175 },
  { t: 0.72, depth: 4000, worldY: -265 },
  { t: 0.86, depth: 6000, worldY: -340 },
  { t: 1.0, depth: 10935, worldY: -420 },
];

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function scrollToDepth(t: number): number {
  const ct = clamp(t, 0, 1);
  for (let i = 0; i < KNOTS.length - 1; i++) {
    const a = KNOTS[i];
    const b = KNOTS[i + 1];
    if (ct <= b.t) {
      const u = (ct - a.t) / (b.t - a.t);
      return lerp(a.depth, b.depth, u);
    }
  }
  return KNOTS[KNOTS.length - 1].depth;
}

export function depthToScroll(depthMeters: number): number {
  const cd = clamp(depthMeters, KNOTS[0].depth, KNOTS[KNOTS.length - 1].depth);
  for (let i = 0; i < KNOTS.length - 1; i++) {
    const a = KNOTS[i];
    const b = KNOTS[i + 1];
    if (cd <= b.depth) {
      const u = (cd - a.depth) / (b.depth - a.depth);
      return lerp(a.t, b.t, u);
    }
  }
  return 1;
}

export function scrollToWorldY(t: number): number {
  const ct = clamp(t, 0, 1);
  for (let i = 0; i < KNOTS.length - 1; i++) {
    const a = KNOTS[i];
    const b = KNOTS[i + 1];
    if (ct <= b.t) {
      const u = (ct - a.t) / (b.t - a.t);
      return lerp(a.worldY, b.worldY, u);
    }
  }
  return KNOTS[KNOTS.length - 1].worldY;
}

export function depthToWorldY(depthMeters: number): number {
  const cd = clamp(depthMeters, KNOTS[0].depth, KNOTS[KNOTS.length - 1].depth);
  for (let i = 0; i < KNOTS.length - 1; i++) {
    const a = KNOTS[i];
    const b = KNOTS[i + 1];
    if (cd <= b.depth) {
      const u = (cd - a.depth) / (b.depth - a.depth);
      return lerp(a.worldY, b.worldY, u);
    }
  }
  return KNOTS[KNOTS.length - 1].worldY;
}

export const OCEAN_ZONES: OceanZone[] = [
  {
    id: 'surface',
    indexLabel: '00',
    name: 'Okyanus Yüzeyi',
    scientificName: 'Atmosfer – Deniz Ara Yüzeyi',
    titleTop: 'OKYANUSUN',
    titleBottom: 'DERİNLİKLERİNE',
    depthStart: -40,
    depthEnd: 0,
    depthRangeLabel: '+40 m – 0 m',
    lightSummary: '%100 Güneş Işığı',
    tempSummary: '24°C – 26°C',
    pressureSummary: '1 ATM',
    description:
      'R/V ABİSAL oşinografi araştırma gemisinin güvertesinden derinliklere uzanan çelik araştırma kablosu boyunca, okyanusun 5 ana ekolojik kuşağına doğru dikey bir keşif dalışı başlatın.',
    highlights: [
      'Güneş ışığının su yüzeyinde kırılması ve dalga dinamiği',
      'Atmosferik gaz alışverişi ve fitoplankton üretiminin başlangıcı',
      '10.935 metre derinliğe uzanan telemetri halatı',
    ],
    accentColor: '#FF6B4A',
    scrollAnchor: 0.0,
  },
  {
    id: 'epipelagic',
    indexLabel: '01',
    name: 'Güneş Işığı Kuşağı',
    scientificName: 'Epipelajik Zon',
    titleTop: 'GÜNEŞ IŞIĞI',
    titleBottom: 'KUŞAĞI',
    depthStart: 0,
    depthEnd: 200,
    depthRangeLabel: '0 m – 200 m',
    lightSummary: '%100 → %1 Işık',
    tempSummary: '24°C → 15°C',
    pressureSummary: '1 – 21 ATM',
    description:
      'Fotosentezin gerçekleşebildiği tek okyanus katmanıdır. Güneş ışınlarının süzüldüğü bu aydınlık ve sıcak sularda okyanus yaşamının yaklaşık %90’ı yoğunlaşır.',
    highlights: [
      'Fitoplanktonlar Dünya oksijeninin %50’sinden fazlasını üretir',
      'Hızlı yüzücü avcılar ve göçmen deniz kaplumbağalarının yaşam alanı',
      '200 metreden sonra fotosentez tamamen sona erer',
    ],
    accentColor: '#38E8FF',
    scrollAnchor: 0.21,
  },
  {
    id: 'mesopelagic',
    indexLabel: '02',
    name: 'Alacakaranlık Kuşağı',
    scientificName: 'Mezopelajik Zon',
    titleTop: 'ALACAKARANLIK',
    titleBottom: 'KUŞAĞI',
    depthStart: 200,
    depthEnd: 1000,
    depthRangeLabel: '200 m – 1.000 m',
    lightSummary: '%1 → %0,001 Işık',
    tempSummary: '15°C → 4°C',
    pressureSummary: '21 – 101 ATM',
    description:
      'Güneş ışığının mavi dalga boylarının bile hızla tükendiği loş geçiş bölgesidir. Canlılar avlanmak ve gizlenmek için biyolüminesans (biyolojik ışık) üretmeye başlar.',
    highlights: [
      'Dünyanın en büyük hayvan göçü (Diel Dikey Göç) her gece burada yaşanır',
      'Dev gözlü kafadanbacaklılar ve derin dalış yapan ispermeçet balinaları',
      'Termoklin tabakasında su sıcaklığı hızla 4°C seviyesine düşer',
    ],
    accentColor: '#5B9EFF',
    scrollAnchor: 0.42,
  },
  {
    id: 'bathypelagic',
    indexLabel: '03',
    name: 'Gece Yarısı Kuşağı',
    scientificName: 'Batipelajik Zon',
    titleTop: 'GECE YARISI',
    titleBottom: 'KUŞAĞI',
    depthStart: 1000,
    depthEnd: 4000,
    depthRangeLabel: '1.000 m – 4.000 m',
    lightSummary: '%0 Güneş Işığı',
    tempSummary: '4°C → 2,5°C',
    pressureSummary: '101 – 401 ATM',
    description:
      'Güneş ışığının asla ulaşamadığı mutlak karanlık diyarıdır. Tek ışık kaynağı canlıların kendi kimyasal reaksiyonlarıyla ürettiği biyolüminesans parıltılardır.',
    highlights: [
      '400 atmosfere varan ezici hidrostatik basınç',
      'Enerji tasarrufu için yavaş metabolizma ve dev çene adaptasyonları',
      'Yukarıdan yağan organik parçacıklar ("Deniz Karı") temel besin kaynağıdır',
    ],
    accentColor: '#8B7BFF',
    scrollAnchor: 0.62,
  },
  {
    id: 'abyssopelagic',
    indexLabel: '04',
    name: 'Abisal Kuşak',
    scientificName: 'Abisopelajik Zon',
    titleTop: 'ABİSAL',
    titleBottom: 'KUŞAK',
    depthStart: 4000,
    depthEnd: 6000,
    depthRangeLabel: '4.000 m – 6.000 m',
    lightSummary: '%0 Güneş Işığı',
    tempSummary: '2,5°C → 1,5°C',
    pressureSummary: '401 – 601 ATM',
    description:
      'Yunanca "dipsiz" anlamına gelen abis tabakası, okyanus tabanının geniş ovalarını kaplar. Dondurucu soğuk ve yüksek basınca rağmen özelleşmiş hassas canlılar yaşar.',
    highlights: [
      'Dünya okyanus hacminin neredeyse yarısını oluşturan dev karanlık kütle',
      'Hava kesesi olmayan, jelatinimsi dokulu esnek gövde yapıları',
      'Biyolüminesan tuzaklar ve ultra hassas basınç algılayıcılar',
    ],
    accentColor: '#C07BFF',
    scrollAnchor: 0.78,
  },
  {
    id: 'hadal',
    indexLabel: '05',
    name: 'Hadal Kuşak — Mariana Çukuru',
    scientificName: 'Hadalpelajik Zon (Challenger Deep)',
    titleTop: 'HADAL KUŞAK',
    titleBottom: 'MARİANA ÇUKURU',
    depthStart: 6000,
    depthEnd: 10935,
    depthRangeLabel: '6.000 m – 10.935 m',
    lightSummary: '%0 Güneş Işığı',
    tempSummary: '1,0°C (Bacalarda 400°C)',
    pressureSummary: '601 – 1.100 ATM',
    description:
      'Yeryüzünün en derin okyanus hendekleri. Challenger Deep tabanında basınç, her santimetrekareye yaklaşık 1,1 ton ağırlık binecek kadar aşırıdır. Hidrotermal bacalar güneşsiz kemosentez ekosistemini besler.',
    highlights: [
      '10.935 metre derinlikle Everest Dağı’ndan daha derin bir vadi',
      'Hidrotermal bacalarda 400°C’ye ulaşan mineral yüklü sıcak akıntılar',
      'Piezo-toleranslı (basınç seven) salyangoz balıkları ve kemosentetik tüp solucanları',
    ],
    accentColor: '#FF6B4A',
    scrollAnchor: 0.94,
  },
];

export function getZoneAtDepth(depthMeters: number): OceanZone {
  if (depthMeters < 0) return OCEAN_ZONES[0];
  for (let i = 1; i < OCEAN_ZONES.length; i++) {
    if (depthMeters <= OCEAN_ZONES[i].depthEnd) {
      return OCEAN_ZONES[i];
    }
  }
  return OCEAN_ZONES[OCEAN_ZONES.length - 1];
}

export function getTelemetryAtDepth(depthMeters: number): TelemetrySnapshot {
  const zone = getZoneAtDepth(depthMeters);
  if (depthMeters <= 0) {
    return {
      depthMeters,
      pressureAtm: 1,
      tempC: 25.4,
      lightPct: 100,
      zone,
    };
  }

  const pressureAtm = Math.round(1 + depthMeters / 10);

  let tempC = 24.5;
  if (depthMeters <= 200) {
    tempC = lerp(24.5, 15.0, depthMeters / 200);
  } else if (depthMeters <= 1000) {
    tempC = lerp(15.0, 4.0, (depthMeters - 200) / 800);
  } else if (depthMeters <= 4000) {
    tempC = lerp(4.0, 2.5, (depthMeters - 1000) / 3000);
  } else if (depthMeters <= 6000) {
    tempC = lerp(2.5, 1.5, (depthMeters - 4000) / 2000);
  } else {
    tempC = lerp(1.5, 1.1, (depthMeters - 6000) / 4935);
  }

  let lightPct = 0;
  if (depthMeters <= 200) {
    lightPct = 100 * Math.exp(-depthMeters * 0.023);
  } else if (depthMeters <= 1000) {
    lightPct = 1.0 * Math.exp(-(depthMeters - 200) * 0.0086);
  } else {
    lightPct = 0;
  }

  return {
    depthMeters,
    pressureAtm,
    tempC: Number(tempC.toFixed(1)),
    lightPct: Number(lightPct.toFixed(lightPct >= 1 ? 1 : 3)),
    zone,
  };
}

const PHOTO_CREDITS: Record<string, string> = {
  'sea-turtle': 'Charles J. Sharp / Wikimedia Commons',
  'dolphin-pod': 'NOAA National Undersea Research Program',
  'tuna-school': 'OpenCage / Osaka Kaiyukan Aquarium',
  'great-white': 'Sharkcrew / Guadalupe Island Underwater',
  'manta-ray': 'Bernard Dupont / Sipadan Underwater',
  'moon-jellyfish': 'André Karwath / Wikimedia Commons',
  lanternfish: 'Straits of Messina / Wikimedia Commons',
  'sperm-whale': 'Gabriel Barathieu / Réunion Underwater',
  'giant-squid': 'NOAA Photo Library / Ocean Exploration',
  'vampire-squid': 'NOAA National Marine Sanctuaries (MBNMS)',
  anglerfish: 'NOAA Okeanos Explorer (2016)',
  'atolla-jelly': 'NOAA Operation Deep Scope (2004)',
  viperfish: 'NOAA Ocean Exploration (2022)',
  'dumbo-octopus': 'NOAA Okeanos Explorer (2014)',
  'gulper-eel': 'NOAA / NASA Marine Archive',
  'mariana-snailfish': 'Kitty Mecklenburg / NOAA Arctic Archive',
  'giant-amphipod': 'Russ Hopcroft / NOAA Ocean Exploration',
  'tube-worms': 'NOAA Okeanos Explorer, Galapagos Rift',
  'deep-sub': 'ROV Hercules / NOAA Institute for Exploration',
  titanic: 'NOAA / IFE / URI — ROV Hercules (2004)',
  'sammy-b': 'Victor Vescovo / Caladan Oceanic (2022)',
};

const RAW_CREATURES: Omit<CreatureInfo, 'imageUrl' | 'photoCredit'>[] = [
  {
    id: 'sea-turtle',
    name: 'Yeşil Deniz Kaplumbağası',
    latinName: 'Chelonia mydas',
    zoneId: 'epipelagic',
    depthMeters: 25,
    depthRangeText: '0 – 50 m',
    maxLength: '1,4 m',
    diet: 'Deniz çayırları ve algler (Otçul)',
    adaptation: 'Hidrodinamik kabuğu ve güçlü kürek benzeri ön yüzgeçleri sayesinde binlerce kilometre göç edebilir.',
    bioluminescent: false,
    facts: [
      'Tek nefeste su altında 5 saate kadar dinlenebilir.',
      'Dünyanın manyetik alanını hissederek doğduğu kumsala geri döner.',
      'Yüzeye yakın güneşli sularda beslenir.',
    ],
    modelKey: 'sea_turtle',
    worldX: -6.8,
    worldZ: -4.5,
    scale: 1.35,
    facingDir: 1,
  },
  {
    id: 'dolphin-pod',
    name: 'Afalina Yunusu Sürüsü',
    latinName: 'Tursiops truncatus',
    zoneId: 'epipelagic',
    depthMeters: 45,
    depthRangeText: '0 – 150 m',
    maxLength: '3,8 m',
    diet: 'Küçük balıklar ve kalamarlar',
    adaptation: 'Ekolokasyon (sonar) dalgaları yayarak bulanık sularda bile milimetrik av tespiti yapar.',
    bioluminescent: false,
    facts: [
      'Saatlerce süren sosyal av koordinasyonu ve ıslık iletişimi kurarlar.',
      'Saatte 35 km üzeri sürate çıkabilirler.',
      'Uyurken beyninin bir yarısı uyanık kalır.',
    ],
    modelKey: 'dolphin_pod',
    worldX: 7.4,
    worldZ: -5.2,
    scale: 1.15,
    facingDir: -1,
  },
  {
    id: 'tuna-school',
    name: 'Mavi Yüzgeçli Orkinos',
    latinName: 'Thunnus thynnus',
    zoneId: 'epipelagic',
    depthMeters: 90,
    depthRangeText: '0 – 250 m',
    maxLength: '3,0 m',
    diet: 'Ringa, uskumru ve kalamar',
    adaptation: 'Kısmi sıcakkanlı kas sistemi ve katlanabilen yüzgeç olukları ile okyanusun en hızlı uzun mesafe yüzücülerindendir.',
    bioluminescent: false,
    facts: [
      'Saatte 70 km’ye yaklaşan hızlara ulaşabilir.',
      'Solungaçlarına sürekli su basmak için yaşamı boyunca yüzmek zorundadır.',
      'Atlantik’i birkaç haftada boydan boya geçebilir.',
    ],
    modelKey: 'tuna_school',
    worldX: -5.5,
    worldZ: -6.5,
    scale: 1.0,
    facingDir: 1,
  },
  {
    id: 'great-white',
    name: 'Büyük Beyaz Köpekbalığı',
    latinName: 'Carcharodon carcharias',
    zoneId: 'epipelagic',
    depthMeters: 140,
    depthRangeText: '0 – 1.200 m',
    maxLength: '6,1 m',
    diet: 'Deniz memelileri ve büyük balıklar',
    adaptation: 'Lorenzini ampulleri adı verilen elektro-reseptörlerle avının kalp atışının yaydığı zayıf elektrik alanını algılar.',
    bioluminescent: false,
    facts: [
      'Sırtı koyu gri, karnı beyazdır (karşıt gölgelenme kamuflajı).',
      'Ömrü boyunca 20.000’den fazla üçgen diş yenileyebilir.',
      'Güneş ışığı kuşağının en üst düzey süper avcısıdır.',
    ],
    modelKey: 'great_white',
    worldX: 6.2,
    worldZ: -3.8,
    scale: 1.35,
    facingDir: -1,
  },
  {
    id: 'manta-ray',
    name: 'Dev Okyanus Manta Vatozu',
    latinName: 'Mobula birostris',
    zoneId: 'epipelagic',
    depthMeters: 175,
    depthRangeText: '0 – 200 m',
    maxLength: '7,0 m kanat açıklığı',
    diet: 'Zooplankton ve küçük balık larvaları',
    adaptation: 'Başındaki sefalik boynuz yüzgeçler plankton zengini suyu dev ağzındaki süzgeçlere yönlendirir.',
    bioluminescent: false,
    facts: [
      'Tüm balıklar arasında vücut oranına göre en büyük beyne sahiptir.',
      'Sualtı kanat çırpışı uçuş dinamiğine benzer.',
      'İğnesizdir ve insanlara karşı tamamen zararsızdır.',
    ],
    modelKey: 'manta_ray',
    worldX: -6.5,
    worldZ: -4.2,
    scale: 1.4,
    facingDir: 1,
  },
  {
    id: 'moon-jellyfish',
    name: 'Pelajik Ay Denizanası',
    latinName: 'Aurelia aurita',
    zoneId: 'mesopelagic',
    depthMeters: 320,
    depthRangeText: '50 – 450 m',
    maxLength: '45 cm çap',
    diet: 'Plankton ve mikroskopik kabuklular',
    adaptation: 'Vücudunun %95’i sudan oluşur; ritmik çan kasılmalarıyla minimum enerji harcayarak süzülür.',
    bioluminescent: true,
    facts: [
      'Beyni, kalbi ve kemikleri yoktur; dağılmış sinir ağıyla hareket eder.',
      'Yarı saydam gövdesi alacakaranlıkta neredeyse görünmez olur.',
      'Çan kenarındaki dört at nalı şekilli organıyla tanınır.',
    ],
    modelKey: 'jellyfish',
    worldX: 5.8,
    worldZ: -3.2,
    scale: 1.35,
    facingDir: -1,
  },
  {
    id: 'lanternfish',
    name: 'Fenerli Balık Sürüsü',
    latinName: 'Myctophum punctatum',
    zoneId: 'mesopelagic',
    depthMeters: 520,
    depthRangeText: '200 – 1.000 m',
    maxLength: '15 cm',
    diet: 'Kopepodlar ve kril',
    adaptation: 'Karın altındaki fotofor ışık organları, yukarıdan gelen loş mavi ışığı taklit ederek silüetini gizler (karşı aydınlatma).',
    bioluminescent: true,
    facts: [
      'Dünyadaki tüm derin deniz balık biyokütlesinin yaklaşık %65’ini oluşturur.',
      'Her akşam beslenmek için yüzeye yüzlerce metre göç ederler.',
      'Sonar cihazlarını "sahte deniz tabanı" gibi yanıltacak kadar yoğun sürüler kurarlar.',
    ],
    modelKey: 'lanternfish_school',
    worldX: -5.2,
    worldZ: -5.0,
    scale: 1.15,
    facingDir: 1,
  },
  {
    id: 'sperm-whale',
    name: 'İspermeçet Balinası',
    latinName: 'Physeter macrocephalus',
    zoneId: 'mesopelagic',
    depthMeters: 680,
    depthRangeText: '0 – 2.200 m',
    maxLength: '18,0 m',
    diet: 'Dev kalamar ve derin su balıkları',
    adaptation: 'Kaslarında yüksek oranda miyoglobin depolar; kalp atışını yavaşlatarak tek nefeste 90 dakika derine dalar.',
    bioluminescent: false,
    facts: [
      'Dünyanın en büyük dişli avcısı ve en büyük beyinli canlısıdır.',
      'Başındaki spermaceti organı 230 desibele varan sonar tıklamaları üretir.',
      'Alacakaranlık kuşağında dev kalamarlarla sık sık mücadele eder.',
    ],
    modelKey: 'sperm_whale',
    worldX: 7.8,
    worldZ: -7.5,
    scale: 1.55,
    facingDir: -1,
  },
  {
    id: 'giant-squid',
    name: 'Dev Kalamar',
    latinName: 'Architeuthis dux',
    zoneId: 'mesopelagic',
    depthMeters: 860,
    depthRangeText: '300 – 1.100 m',
    maxLength: '13,0 m',
    diet: 'Derin su balıkları ve diğer kafadanbacaklılar',
    adaptation: 'Bir yemek tabağı büyüklüğündeki (27 cm) gözleri, zifiri alacakaranlıktaki en zayıf biyolüminesan parıltıyı bile yakalar.',
    bioluminescent: false,
    facts: [
      'Hayvanlar aleminin en büyük gözlerine sahiptir.',
      '8 kısa kolu ve avı yakalayan 2 ultra uzun yakalama dokunaçı vardır.',
      'Sıvı amonyum klorür kesecikleri sayesinde suda askıda kalır.',
    ],
    modelKey: 'giant_squid',
    worldX: -6.8,
    worldZ: -5.0,
    scale: 1.35,
    facingDir: 1,
  },
  {
    id: 'vampire-squid',
    name: 'Vampir Kalamar',
    latinName: 'Vampyroteuthis infernalis',
    zoneId: 'bathypelagic',
    depthMeters: 1650,
    depthRangeText: '600 – 2.500 m',
    maxLength: '30 cm',
    diet: 'Deniz karı (organik döküntü)',
    adaptation: 'Oksijenin neredeyse tükendiği minimum oksijen kuşağında hayatta kalabilen eşsiz hemocyanin kan pigmentine sahiptir.',
    bioluminescent: true,
    facts: [
      'Adına rağmen kan emmez; dokunaçlarıyla dökülen organik karı toplar.',
      'Tehlike anında mürekkep yerine parlayan biyolüminesan mukus bulutu püskürtür.',
      'Gözleri vücut oranına göre dünyadaki en büyük gözlerdir.',
    ],
    modelKey: 'vampire_squid',
    worldX: 5.5,
    worldZ: -3.5,
    scale: 1.45,
    facingDir: -1,
  },
  {
    id: 'anglerfish',
    name: 'Kambur Fener Balığı',
    latinName: 'Melanocetus johnsonii',
    zoneId: 'bathypelagic',
    depthMeters: 2200,
    depthRangeText: '1.000 – 3.500 m',
    maxLength: '20 cm (dişi)',
    diet: 'Büyük derin su balıkları ve kabuklular',
    adaptation: 'Başından uzanan olta (illicium) ucundaki simbiyotik bakteriler karanlıkta avları cezbeden parlak mavi bir fener yakar.',
    bioluminescent: true,
    facts: [
      'Esnek midesi sayesinde kendi boyundan daha büyük avları yutabilir.',
      'İğne gibi geriye kıvrık dişleri avın kaçmasını imkansız kılar.',
      'Erkekleri dişilerden kat kat küçüktür ve dişinin vücuduna parazit olarak kaynaşır.',
    ],
    modelKey: 'anglerfish',
    worldX: -5.6,
    worldZ: -3.6,
    scale: 1.5,
    facingDir: 1,
  },
  {
    id: 'atolla-jelly',
    name: 'Atolla Alarm Denizanası',
    latinName: 'Atolla wyvillei',
    zoneId: 'bathypelagic',
    depthMeters: 2850,
    depthRangeText: '1.000 – 4.000 m',
    maxLength: '20 cm',
    diet: 'Küçük kabuklular ve yüzen organizmalar',
    adaptation: 'Saldırıya uğradığında çan çevresinde dönen elektrik mavisi biyolüminesan "hırsız alarmı" yakarak daha büyük avcıları saldırganın üzerine çeker.',
    bioluminescent: true,
    facts: [
      'Döner ışık halkası 100 metreden fazla mesafeden görülebilir.',
      'Uzun tek bir takipçi dokunaçı avı yakalamak için arkasından süzülür.',
      'Koyu kırmızı rengi karanlıkta tamamen görünmez olmasını sağlar.',
    ],
    modelKey: 'atolla_jelly',
    worldX: 5.8,
    worldZ: -4.0,
    scale: 1.4,
    facingDir: -1,
  },
  {
    id: 'viperfish',
    name: 'Sloane Engerek Balığı',
    latinName: 'Chauliodus sloani',
    zoneId: 'bathypelagic',
    depthMeters: 3500,
    depthRangeText: '500 – 4.000 m',
    maxLength: '35 cm',
    diet: 'Fenerli balıklar ve derin deniz karidesleri',
    adaptation: 'Saydam dişleri o kadar uzundur ki ağzını kapattığında gözlerinin hizasına kadar kıvrılır; menteşeli kafatası büyük avlara yer açar.',
    bioluminescent: true,
    facts: [
      'Gövde boyunca uzanan yüzlerce fotofor ile karanlıkta parlar.',
      'Av yakalarken çenesini 90 dereceden fazla geriye yatırır.',
      'İlk omuru darbeyi emen şok emici bir yastık görevi görür.',
    ],
    modelKey: 'viperfish',
    worldX: -6.2,
    worldZ: -4.2,
    scale: 1.35,
    facingDir: 1,
  },
  {
    id: 'dumbo-octopus',
    name: 'Dumbo Ahtapotu',
    latinName: 'Grimpoteuthis',
    zoneId: 'abyssopelagic',
    depthMeters: 4600,
    depthRangeText: '3.000 – 5.500 m',
    maxLength: '35 cm',
    diet: 'Deniz solucanları ve dip kabukluları',
    adaptation: 'Kafasının iki yanındaki kulak benzeri yüzgeçleri çırparak aşırı basınç altında enerji tasarrufuyla süzülür.',
    bioluminescent: false,
    facts: [
      'Bilinen en derin sularda yaşayan ahtapot cinsidir.',
      'Yırtıcı azlığından dolayı mürekkep kesesi zamanla körelmiştir.',
      'Avını parçalamak yerine bütün olarak yutar.',
    ],
    modelKey: 'dumbo_octopus',
    worldX: 5.2,
    worldZ: -3.5,
    scale: 1.45,
    facingDir: -1,
  },
  {
    id: 'gulper-eel',
    name: 'Pelikan Yılan Balığı',
    latinName: 'Eurypharynx pelecanoides',
    zoneId: 'abyssopelagic',
    depthMeters: 5350,
    depthRangeText: '1.500 – 6.000 m',
    maxLength: '1,0 m',
    diet: 'Küçük balıklar ve karidesler',
    adaptation: 'Kendi gövdesinden büyük olan torba çenesi su içinde dev bir kepçe gibi açılarak tüm küçük canlıları içine çeker.',
    bioluminescent: true,
    facts: [
      'Kamçı şeklindeki uzun kuyruğunun ucunda pembe-turuncu parlayan bir yem bulunur.',
      'Yüzme kesesi ve gerçek kaburgaları yoktur.',
      'Dev çenesi açıldığında gövdesi tamamen balon gibi şişebilir.',
    ],
    modelKey: 'gulper_eel',
    worldX: -5.8,
    worldZ: -4.5,
    scale: 1.35,
    facingDir: 1,
  },
  {
    id: 'mariana-snailfish',
    name: 'Mariana Salyangoz Balığı',
    latinName: 'Pseudoliparis swirei',
    zoneId: 'hadal',
    depthMeters: 7900,
    depthRangeText: '6.000 – 8.336 m',
    maxLength: '28 cm',
    diet: 'Hadal amfipodlar ve küçük kabuklular',
    adaptation: 'Hücre zarlarında yüksek oranda TMAO (trimetilamin oksit) biriktirerek proteinlerin 800+ ATM basınçta ezilmesini önler.',
    bioluminescent: false,
    facts: [
      'Bilim tarafından kaydedilen en derinlerde yaşayan omurgalı balıklardandır.',
      'Kafatasında basınç değişimine uyum sağlayan açık kıkırdak boşluklar vardır.',
      'Yarı saydam derisi altından iç organları bile seçilebilir.',
    ],
    modelKey: 'mariana_snailfish',
    worldX: 5.0,
    worldZ: -3.8,
    scale: 1.45,
    facingDir: -1,
  },
  {
    id: 'giant-amphipod',
    name: 'Hadal Dev Amfipod',
    latinName: 'Alicella gigantea',
    zoneId: 'hadal',
    depthMeters: 9400,
    depthRangeText: '6.500 – 10.900 m',
    maxLength: '34 cm',
    diet: 'Tabana düşen organik leşler',
    adaptation: 'Abisal devleşme (abyssal gigantism) sayesinde soğuk ve besin kıtlığı olan hendeklerde normal amfipodlardan 20 kat büyür.',
    bioluminescent: false,
    facts: [
      'Aşırı düşük metabolizması sayesinde aylarca aç kalabilir.',
      'Alüminyum hidroksit zırhı kabuğunun asidik derin sularda erimesini engeller.',
      'Mariana Çukuru’nun başlıca temizlikçilerindendir.',
    ],
    modelKey: 'giant_amphipod',
    worldX: -5.2,
    worldZ: -3.5,
    scale: 1.4,
    facingDir: 1,
  },
  {
    id: 'tube-worms',
    name: 'Hidrotermal Dev Tüp Solucanları',
    latinName: 'Riftia pachyptila',
    zoneId: 'hadal',
    depthMeters: 10820,
    depthRangeText: 'Hidrotermal Bacalar (~10.800 m)',
    maxLength: '2,4 m',
    diet: 'Kemosentez (Sülfür bakterileri ile ortak yaşam)',
    adaptation: 'Ağzı ve sindirim sistemi yoktur; parlak kırmızı solungaçları sudaki zehirli hidrojen sülfürü emerek içindeki bakterilere enerji sağlar.',
    bioluminescent: false,
    facts: [
      'Güneş ışığına sıfır bağımlılıkla yaşayan nadir ekosistemlerin temelidir.',
      'Kitin tüpleri yüksek sıcaklık ve ağır metallere dayanıklıdır.',
      'Hidrotermal bacaların çevresinde yoğun koloniler oluşturur.',
    ],
    modelKey: 'tube_worms',
    worldX: 6.2,
    worldZ: -5.2,
    scale: 1.15,
    facingDir: -1,
  },
];

const ASSET_BASE = import.meta.env.BASE_URL;

export const CREATURES: CreatureInfo[] = RAW_CREATURES.map((c) => ({
  ...c,
  imageUrl: `${ASSET_BASE}images/${c.id}.jpg`,
  photoCredit: PHOTO_CREDITS[c.id] ?? 'NOAA / Wikimedia Commons',
}));

const RAW_LANDMARKS: Omit<LandmarkInfo, 'imageUrl' | 'photoCredit'>[] = [
  {
    kind: 'landmark',
    id: 'deep-sub',
    name: 'DSV Derin Keşif Denizaltısı',
    subtitle: 'İnsanlı Oşinografik Batiskaf Aracı',
    zoneId: 'mesopelagic',
    depthMeters: 750,
    depthRangeText: '200 – 4.500 m Operasyon Kapasitesi',
    yearOrStat: '76 ATM Basınç • 3 Mürettebat',
    location: 'Alacakaranlık Kuşağı Devriyesi',
    condition: 'Aktif Bilimsel Görevde',
    description:
      'Titanyum basınç küresi, akrilik gözlem kubbesi ve çift robotik numune koluyla donatılmış derin deniz araştırma denizaltısı; alacakaranlık kuşağındaki biyolüminesan yaşamı görüntüler.',
    facts: [
      'Kalın dökme akrilik gözlem penceresi 450 ATM üzerindeki basınca dayanır.',
      'Yüksek güçlü LED projektörleri karanlıkta 25 metre menzilli tarama yapar.',
      'Robotik kolları hassas biyolojik ve jeolojik örnekler toplar.',
    ],
    modelKey: 'deep_sub',
    worldX: -5.2,
    worldZ: -4.2,
    scale: 1.18,
  },
  {
    kind: 'landmark',
    id: 'titanic',
    name: 'RMS Titanic Batığı',
    subtitle: '1912 Kuzey Atlantik Tarihi Gemi Batığı',
    zoneId: 'bathypelagic',
    depthMeters: 3800,
    depthRangeText: '3.800 m (Gece Yarısı Kuşağı Tabanı)',
    yearOrStat: '15 Nisan 1912 • 381 ATM Basınç',
    location: 'Kuzey Atlantik (41°43′K 49°56′B)',
    condition: 'Pas Sarkıtları (Halomonas titanicae)',
    description:
      '1912’de batan RMS Titanic’in ikonik pruva (baş) bölümü, 3.800 metre derinlikte zifiri karanlık bir denizaltı silt düzlüğünde, otonom keşif ROV’unun projektörleri altında yatmaktadır.',
    facts: [
      '1985 yılında Dr. Robert Ballard ve Jean-Louis Michel tarafından keşfedildi.',
      'Pruva ve kıç bölümleri deniz tabanında yaklaşık 600 metre arayla yatmaktadır.',
      'Demir yiyen Halomonas titanicae bakterileri gövdede dev pas sarkıtları (rusticle) oluşturur.',
      'Üzerindeki 381 ATM su basıncı, yüzey basıncının yaklaşık 381 katıdır.',
    ],
    modelKey: 'titanic',
    worldX: 4.8,
    worldZ: -7.5,
    scale: 1.12,
  },
  {
    kind: 'landmark',
    id: 'sammy-b',
    name: 'USS Samuel B. Roberts (DE-413)',
    subtitle: 'Dünyanın Bilinen En Derin Gemi Batığı',
    zoneId: 'hadal',
    depthMeters: 6895,
    depthRangeText: '6.895 m (Hadal Kuşak Yamacı)',
    yearOrStat: '25 Ekim 1944 • 690 ATM Basınç',
    location: 'Filipin Denizi (Samar Muharebesi)',
    condition: '6.895 m’de İki Parça Halinde Korunmuş',
    description:
      'II. Dünya Savaşı muhribi USS Samuel B. Roberts, 2022’de 6.895 metre derinlikte keşfedilerek insanlık tarihinin bilinen en derin gemi batığı unvanını almıştır.',
    facts: [
      '6.895 metre derinlikte 690 atmosfere yakın ezici basınç altındadır.',
      '2022 yılında Victor Vescovo tarafından DSV Limiting Factor ile görüntülendi.',
      'Hadal hendek yamacında pruva ve 127 mm top tareti hala ayırt edilebilir.',
    ],
    modelKey: 'sammy_b',
    worldX: -4.8,
    worldZ: -6.2,
    scale: 1.05,
  },
];

export const LANDMARKS: LandmarkInfo[] = RAW_LANDMARKS.map((l) => ({
  ...l,
  imageUrl: `${ASSET_BASE}images/${l.id}.jpg`,
  photoCredit: PHOTO_CREDITS[l.id] ?? 'NOAA / Wikimedia Commons',
}));
