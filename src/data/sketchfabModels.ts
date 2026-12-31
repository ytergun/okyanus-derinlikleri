interface SketchfabModel {
  uid: string;
  author: string;
  slug: string;
  nonCommercial?: true;
}

// Assets use CC BY 4.0 unless nonCommercial is set.
export const sketchfabModels: Partial<Record<string, SketchfabModel>> = {
  'sea-turtle': { uid: '442800e6cfe0447ba51327f863c45d7e', author: 'C.J..Goldman', slug: 'sea-turtle' },
  'great-white': { uid: 'bf81b64f0121443da38112f706b7356f', author: 'Sealife Fan 3', slug: 'great-white-shark' },
  'sperm-whale': { uid: '37dd875ead1b44318b682a978ed53983', author: 'nolanfa', slug: 'sperm-whale-animated-marine-mammals-series' },
  'giant-squid': { uid: '4823127eab7c4d8a81a9f72a96fd89db', author: 'Bluh', slug: 'giant-squid' },
  anglerfish: { uid: 'ffd60be88abc41309ed5071ecfadd4c2', author: 'all of life', slug: 'angler-fish' },
  'vampire-squid': { uid: '4a19c53d3f8b43af884299caab48fe9d', author: 'Razan Negm, Vanessa Celine ve Maria Drăgan', slug: 'vampire-squid' },
  'dumbo-octopus': { uid: 'b798bba56507441fb9abf959128f5f26', author: 'APO', slug: 'opisthoteuthidae-dumbo-octopus' },
  'dolphin-pod': { uid: '4bb04fa58d6846938e07bb38507e3f3a', author: 'popcornbag', slug: 'bottlenose-dolphin' },
  'tuna-school': { uid: '2509e7a719974132b7be09fe287eadc9', author: 'tuna_3608', slug: 'bluefin-tuna' },
  'manta-ray': { uid: 'cdc4752c492c43559caa4cfb528000d8', author: 'misaooo', slug: 'manta', nonCommercial: true },
  'moon-jellyfish': { uid: '3d911c511f2744ec9bfb99d46d2d6e14', author: 'n-', slug: 'simple-moon-jellyfish-baked-animation' },
  'lanternfish': { uid: '2f4cebdd22a049cdb41e76028b2e6d5c', author: 'jasonstrougo', slug: 'lanternfishcache-01' },
  'gulper-eel': { uid: 'fbae0106acab48f4869141df9d8c37da', author: 'SpaceGolby', slug: 'gulper-eel-eurypharynx-pelecanoides' },
  'mariana-snailfish': { uid: '8a16edacaa274169af8a951cfbbf813f', author: 'fishguy', slug: 'mariana-snailfish' },
  'tube-worms': { uid: '7ed57202b36843c08b2340bd8ac50442', author: 'Scientart', slug: 'riftia-pachyptila' },
};
