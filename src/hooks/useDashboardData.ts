import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Kartensets, PokemonKarten, Sammlungsstatus } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [kartensets, setKartensets] = useState<Kartensets[]>([]);
  const [pokemonKarten, setPokemonKarten] = useState<PokemonKarten[]>([]);
  const [sammlungsstatus, setSammlungsstatus] = useState<Sammlungsstatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [kartensetsData, pokemonKartenData, sammlungsstatusData] = await Promise.all([
        LivingAppsService.getKartensets(),
        LivingAppsService.getPokemonKarten(),
        LivingAppsService.getSammlungsstatus(),
      ]);
      setKartensets(kartensetsData);
      setPokemonKarten(pokemonKartenData);
      setSammlungsstatus(sammlungsstatusData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [kartensetsData, pokemonKartenData, sammlungsstatusData] = await Promise.all([
          LivingAppsService.getKartensets(),
          LivingAppsService.getPokemonKarten(),
          LivingAppsService.getSammlungsstatus(),
        ]);
        setKartensets(kartensetsData);
        setPokemonKarten(pokemonKartenData);
        setSammlungsstatus(sammlungsstatusData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const kartensetsMap = useMemo(() => {
    const m = new Map<string, Kartensets>();
    kartensets.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kartensets]);

  const pokemonKartenMap = useMemo(() => {
    const m = new Map<string, PokemonKarten>();
    pokemonKarten.forEach(r => m.set(r.record_id, r));
    return m;
  }, [pokemonKarten]);

  return { kartensets, setKartensets, pokemonKarten, setPokemonKarten, sammlungsstatus, setSammlungsstatus, loading, error, fetchAll, kartensetsMap, pokemonKartenMap };
}