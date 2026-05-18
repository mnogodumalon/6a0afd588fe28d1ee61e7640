import type { EnrichedPokemonKarten, EnrichedSammlungsstatus } from '@/types/enriched';
import type { Kartensets, PokemonKarten, Sammlungsstatus } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface PokemonKartenMaps {
  kartensetsMap: Map<string, Kartensets>;
}

export function enrichPokemonKarten(
  pokemonKarten: PokemonKarten[],
  maps: PokemonKartenMaps
): EnrichedPokemonKarten[] {
  return pokemonKarten.map(r => ({
    ...r,
    kartensetName: resolveDisplay(r.fields.kartenset, maps.kartensetsMap, 'set_name'),
  }));
}

interface SammlungsstatusMaps {
  pokemonKartenMap: Map<string, PokemonKarten>;
}

export function enrichSammlungsstatus(
  sammlungsstatus: Sammlungsstatus[],
  maps: SammlungsstatusMaps
): EnrichedSammlungsstatus[] {
  return sammlungsstatus.map(r => ({
    ...r,
    karteName: resolveDisplay(r.fields.karte, maps.pokemonKartenMap, 'karten_id'),
  }));
}
