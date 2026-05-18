import type { PokemonKarten, Sammlungsstatus } from './app';

export type EnrichedPokemonKarten = PokemonKarten & {
  kartensetName: string;
};

export type EnrichedSammlungsstatus = Sammlungsstatus & {
  karteName: string;
};
