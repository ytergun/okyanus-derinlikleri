import {
  buildDolphinPod,
  buildGiantSquid,
  buildGreatWhite,
  buildLanternfishSchool,
  buildMantaRay,
  buildMoonJellyfish,
  buildSeaTurtle,
  buildSpermWhale,
  buildTunaSchool,
  ProceduralCreature,
} from './speciesPelagic';
import {
  buildAnglerfish,
  buildAtollaJelly,
  buildDumboOctopus,
  buildGiantAmphipod,
  buildGulperEel,
  buildMarianaSnailfish,
  buildTubeWorms,
  buildVampireSquid,
  buildViperfish,
} from './speciesDeep';

export type { ProceduralCreature };

export function createCreatureModel(id: string): ProceduralCreature {
  switch (id) {
    case 'sea-turtle':
      return buildSeaTurtle();
    case 'dolphin-pod':
      return buildDolphinPod();
    case 'tuna-school':
      return buildTunaSchool();
    case 'great-white':
      return buildGreatWhite();
    case 'manta-ray':
      return buildMantaRay();
    case 'moon-jellyfish':
      return buildMoonJellyfish();
    case 'lanternfish':
      return buildLanternfishSchool();
    case 'sperm-whale':
      return buildSpermWhale();
    case 'giant-squid':
      return buildGiantSquid();
    case 'vampire-squid':
      return buildVampireSquid();
    case 'anglerfish':
      return buildAnglerfish();
    case 'atolla-jelly':
      return buildAtollaJelly();
    case 'viperfish':
      return buildViperfish();
    case 'dumbo-octopus':
      return buildDumboOctopus();
    case 'gulper-eel':
      return buildGulperEel();
    case 'mariana-snailfish':
      return buildMarianaSnailfish();
    case 'giant-amphipod':
      return buildGiantAmphipod();
    case 'tube-worms':
      return buildTubeWorms();
    default:
      return buildLanternfishSchool();
  }
}
