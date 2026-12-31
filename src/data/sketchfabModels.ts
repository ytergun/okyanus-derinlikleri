interface SketchfabModel {
  uid: string;
  author: string;
  slug: string;
}

// All models in this list are published under Creative Commons Attribution.
export const sketchfabModels: Partial<Record<string, SketchfabModel>> = {
  'sea-turtle': { uid: '442800e6cfe0447ba51327f863c45d7e', author: 'C.J..Goldman', slug: 'sea-turtle' },
  'great-white': { uid: 'bf81b64f0121443da38112f706b7356f', author: 'Sealife Fan 3', slug: 'great-white-shark' },
  'sperm-whale': { uid: '37dd875ead1b44318b682a978ed53983', author: 'nolanfa', slug: 'sperm-whale-animated-marine-mammals-series' },
  'giant-squid': { uid: '4823127eab7c4d8a81a9f72a96fd89db', author: 'Bluh', slug: 'giant-squid' },
  anglerfish: { uid: 'ffd60be88abc41309ed5071ecfadd4c2', author: 'all of life', slug: 'angler-fish' },
  'vampire-squid': { uid: '4a19c53d3f8b43af884299caab48fe9d', author: 'Razan Negm, Vanessa Celine ve Maria Drăgan', slug: 'vampire-squid' },
  'dumbo-octopus': { uid: 'b798bba56507441fb9abf959128f5f26', author: 'APO', slug: 'opisthoteuthidae-dumbo-octopus' },
};
