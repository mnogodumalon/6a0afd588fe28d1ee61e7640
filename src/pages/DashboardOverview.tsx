import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichPokemonKarten, enrichSammlungsstatus } from '@/lib/enrich';
import type { EnrichedPokemonKarten, EnrichedSammlungsstatus } from '@/types/enriched';
import type { Kartensets, PokemonKarten, Sammlungsstatus } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { IconAlertCircle, IconTool, IconRefresh, IconCheck, IconPlus, IconPencil, IconTrash, IconCards, IconStack2, IconBoxMultiple, IconSearch, IconX, IconChevronDown, IconChevronUp, IconCoin, IconChevronRight } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { KartensetsDialog } from '@/components/dialogs/KartensetsDialog';
import { PokemonKartenDialog } from '@/components/dialogs/PokemonKartenDialog';
import { SammlungsstatusDialog } from '@/components/dialogs/SammlungsstatusDialog';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { Input } from '@/components/ui/input';

const APPGROUP_ID = '6a0afd588fe28d1ee61e7640';
const REPAIR_ENDPOINT = '/claude/build/repair';

// Seltenheit color mapping
const SELTENHEIT_COLORS: Record<string, string> = {
  common: 'bg-gray-100 text-gray-700',
  uncommon: 'bg-green-100 text-green-700',
  rare: 'bg-blue-100 text-blue-700',
  holo_rare: 'bg-purple-100 text-purple-700',
  ultra_rare: 'bg-orange-100 text-orange-700',
  secret_rare: 'bg-yellow-100 text-yellow-800',
  promo: 'bg-pink-100 text-pink-700',
};

const ZUSTAND_COLORS: Record<string, string> = {
  mint: 'bg-emerald-100 text-emerald-700',
  near_mint: 'bg-green-100 text-green-700',
  excellent: 'bg-teal-100 text-teal-700',
  good: 'bg-blue-100 text-blue-700',
  played: 'bg-yellow-100 text-yellow-700',
  poor: 'bg-red-100 text-red-700',
  graded: 'bg-violet-100 text-violet-700',
};

export default function DashboardOverview() {
  const {
    kartensets, pokemonKarten, sammlungsstatus,
    kartensetsMap, pokemonKartenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedPokemonKarten = enrichPokemonKarten(pokemonKarten, { kartensetsMap });
  const enrichedSammlungsstatus = enrichSammlungsstatus(sammlungsstatus, { pokemonKartenMap });

  // UI state
  const [suche, setSuche] = useState('');
  const [expandedSet, setExpandedSet] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'sets' | 'karten' | 'sammlung'>('sets');

  // Dialog state
  const [setDialog, setSetDialog] = useState(false);
  const [editSet, setEditSet] = useState<Kartensets | null>(null);
  const [deleteSet, setDeleteSet] = useState<Kartensets | null>(null);

  const [karteDialog, setKarteDialog] = useState(false);
  const [editKarte, setEditKarte] = useState<EnrichedPokemonKarten | null>(null);
  const [deleteKarte, setDeleteKarte] = useState<EnrichedPokemonKarten | null>(null);
  const [prefilledSetId, setPrefilledSetId] = useState<string | undefined>(undefined);

  const [statusDialog, setStatusDialog] = useState(false);
  const [editStatus, setEditStatus] = useState<EnrichedSammlungsstatus | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<EnrichedSammlungsstatus | null>(null);
  const [prefilledKarteId, setPrefilledKarteId] = useState<string | undefined>(undefined);

  // Computed stats
  const totalKarten = pokemonKarten.length;
  const totalKartenInSammlung = sammlungsstatus.reduce((s, r) => s + (r.fields.anzahl ?? 0), 0);
  const gesamtWert = sammlungsstatus.reduce((s, r) => s + (r.fields.kaufpreis ?? 0), 0);
  const totalSets = kartensets.length;

  // Filtered & searched karten
  const filteredKarten = useMemo(() => {
    if (!suche.trim()) return enrichedPokemonKarten;
    const q = suche.toLowerCase();
    return enrichedPokemonKarten.filter(k =>
      (k.fields.kartenname ?? '').toLowerCase().includes(q) ||
      (k.fields.pokemon_name ?? '').toLowerCase().includes(q) ||
      (k.fields.karten_id ?? '').toLowerCase().includes(q) ||
      k.kartensetName.toLowerCase().includes(q)
    );
  }, [enrichedPokemonKarten, suche]);

  const filteredSammlung = useMemo(() => {
    if (!suche.trim()) return enrichedSammlungsstatus;
    const q = suche.toLowerCase();
    return enrichedSammlungsstatus.filter(s =>
      s.karteName.toLowerCase().includes(q) ||
      (s.fields.lagerort ?? '').toLowerCase().includes(q) ||
      (s.fields.zustand?.label ?? '').toLowerCase().includes(q)
    );
  }, [enrichedSammlungsstatus, suche]);

  // Karten grouped by set
  const kartenBySet = useMemo(() => {
    const m = new Map<string, EnrichedPokemonKarten[]>();
    enrichedPokemonKarten.forEach(k => {
      const setId = extractRecordId(k.fields.kartenset) ?? '__none__';
      if (!m.has(setId)) m.set(setId, []);
      m.get(setId)!.push(k);
    });
    return m;
  }, [enrichedPokemonKarten]);

  // Sammlung lookup by karte record_id
  const sammlungByKarte = useMemo(() => {
    const m = new Map<string, EnrichedSammlungsstatus>();
    enrichedSammlungsstatus.forEach(s => {
      const karteId = extractRecordId(s.fields.karte);
      if (karteId) m.set(karteId, s);
    });
    return m;
  }, [enrichedSammlungsstatus]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Workflow Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="#/intents/sammlungs-erfassung"
          className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow no-underline"
        >
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-foreground truncate">Sammlung erfassen</div>
            <div className="text-sm text-muted-foreground mt-0.5">Set auswählen und Karten geführt zur Sammlung hinzufügen</div>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Sets"
          value={String(totalSets)}
          description="Kartensets gesamt"
          icon={<IconBoxMultiple size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Karten"
          value={String(totalKarten)}
          description="Pokemon-Karten"
          icon={<IconCards size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="In Sammlung"
          value={String(totalKartenInSammlung)}
          description="Karten im Besitz"
          icon={<IconStack2 size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Gesamtwert"
          value={gesamtWert > 0 ? formatCurrency(gesamtWert) : '—'}
          description="Kaufpreise gesamt"
          icon={<IconCoin size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Tab Bar + Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-1 bg-muted rounded-xl p-1">
          {([
            { key: 'sets', label: 'Sets', count: totalSets },
            { key: 'karten', label: 'Karten', count: totalKarten },
            { key: 'sammlung', label: 'Meine Sammlung', count: sammlungsstatus.length },
          ] as const).map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                activeTab === tab.key ? 'bg-primary text-primary-foreground' : 'bg-muted-foreground/20'
              }`}>{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
          {activeTab !== 'sets' && (
            <div className="relative flex-1 sm:w-64">
              <IconSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
              <Input
                value={suche}
                onChange={e => setSuche(e.target.value)}
                placeholder={activeTab === 'karten' ? 'Karte suchen...' : 'Sammlung durchsuchen...'}
                className="pl-8 pr-8 h-9"
              />
              {suche && (
                <button onClick={() => setSuche('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <IconX size={14} />
                </button>
              )}
            </div>
          )}
          <Button
            size="sm"
            onClick={() => {
              if (activeTab === 'sets') { setEditSet(null); setSetDialog(true); }
              else if (activeTab === 'karten') { setEditKarte(null); setPrefilledSetId(undefined); setKarteDialog(true); }
              else { setEditStatus(null); setPrefilledKarteId(undefined); setStatusDialog(true); }
            }}
          >
            <IconPlus size={15} className="mr-1 shrink-0" />
            <span className="hidden sm:inline">Neu</span>
            <span className="sm:hidden">Neu</span>
          </Button>
        </div>
      </div>

      {/* SETS TAB */}
      {activeTab === 'sets' && (
        <div className="space-y-3">
          {kartensets.length === 0 ? (
            <EmptyState
              icon={<IconBoxMultiple size={48} className="text-muted-foreground" />}
              text="Noch keine Kartensets vorhanden"
              action={<Button size="sm" onClick={() => { setEditSet(null); setSetDialog(true); }}><IconPlus size={14} className="mr-1" />Erstes Set anlegen</Button>}
            />
          ) : (
            kartensets.map(set => {
              const kartenImSet = kartenBySet.get(set.record_id) ?? [];
              const isExpanded = expandedSet === set.record_id;
              return (
                <div key={set.record_id} className="border border-border rounded-2xl overflow-hidden bg-card">
                  {/* Set Header */}
                  <div
                    className="flex items-center gap-3 p-4 cursor-pointer hover:bg-accent/30 transition-colors"
                    onClick={() => setExpandedSet(isExpanded ? null : set.record_id)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground truncate">{set.fields.set_name ?? '—'}</span>
                        {set.fields.set_code && (
                          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-md font-mono">{set.fields.set_code}</span>
                        )}
                        {set.fields.erscheinungsjahr && (
                          <span className="text-xs text-muted-foreground">{set.fields.erscheinungsjahr}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <span>{kartenImSet.length} / {set.fields.anzahl_karten ?? '?'} Karten</span>
                        {kartenImSet.length > 0 && set.fields.anzahl_karten && (
                          <div className="flex items-center gap-1.5">
                            <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary rounded-full transition-all"
                                style={{ width: `${Math.min(100, (kartenImSet.length / set.fields.anzahl_karten) * 100)}%` }}
                              />
                            </div>
                            <span>{Math.round((kartenImSet.length / set.fields.anzahl_karten) * 100)}%</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        onClick={e => { e.stopPropagation(); setPrefilledSetId(set.record_id); setEditKarte(null); setKarteDialog(true); }}
                      >
                        <IconPlus size={13} className="mr-1 shrink-0" />
                        <span className="hidden sm:inline">Karte</span>
                      </Button>
                      <button
                        className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                        onClick={e => { e.stopPropagation(); setEditSet(set); setSetDialog(true); }}
                      ><IconPencil size={15} /></button>
                      <button
                        className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                        onClick={e => { e.stopPropagation(); setDeleteSet(set); }}
                      ><IconTrash size={15} /></button>
                      {isExpanded ? <IconChevronUp size={16} className="text-muted-foreground" /> : <IconChevronDown size={16} className="text-muted-foreground" />}
                    </div>
                  </div>

                  {/* Expanded Karten */}
                  {isExpanded && (
                    <div className="border-t border-border">
                      {kartenImSet.length === 0 ? (
                        <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                          Noch keine Karten in diesem Set. <button className="text-primary hover:underline" onClick={() => { setPrefilledSetId(set.record_id); setEditKarte(null); setKarteDialog(true); }}>Jetzt hinzufügen</button>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/50">
                              <tr>
                                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">ID</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Name</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">Typ</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Seltenheit</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground hidden md:table-cell">Sammlung</th>
                                <th className="px-4 py-2 w-20"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {kartenImSet.map(karte => {
                                const sammlung = sammlungByKarte.get(karte.record_id);
                                return (
                                  <tr key={karte.record_id} className="hover:bg-accent/20 transition-colors">
                                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{karte.fields.karten_id ?? '—'}</td>
                                    <td className="px-4 py-2.5">
                                      <div className="font-medium truncate max-w-[140px]">{karte.fields.kartenname ?? karte.fields.pokemon_name ?? '—'}</div>
                                      {karte.fields.kartenname && karte.fields.pokemon_name && (
                                        <div className="text-xs text-muted-foreground truncate">{karte.fields.pokemon_name}</div>
                                      )}
                                    </td>
                                    <td className="px-4 py-2.5 hidden sm:table-cell">
                                      {karte.fields.kartentyp ? (
                                        <span className="text-xs bg-muted px-2 py-0.5 rounded-md">{karte.fields.kartentyp.label}</span>
                                      ) : '—'}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      {karte.fields.seltenheit ? (
                                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SELTENHEIT_COLORS[karte.fields.seltenheit.key] ?? 'bg-muted text-muted-foreground'}`}>
                                          {karte.fields.seltenheit.label}
                                        </span>
                                      ) : '—'}
                                    </td>
                                    <td className="px-4 py-2.5 hidden md:table-cell">
                                      {sammlung ? (
                                        <div className="flex items-center gap-2">
                                          <span className="text-xs font-medium">{sammlung.fields.anzahl ?? 0}x</span>
                                          {sammlung.fields.zustand && (
                                            <span className={`text-xs px-1.5 py-0.5 rounded-full ${ZUSTAND_COLORS[sammlung.fields.zustand.key] ?? 'bg-muted text-muted-foreground'}`}>
                                              {sammlung.fields.zustand.label}
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <button
                                          className="text-xs text-primary hover:underline"
                                          onClick={() => { setPrefilledKarteId(karte.record_id); setEditStatus(null); setStatusDialog(true); }}
                                        >Zur Sammlung hinzufügen</button>
                                      )}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <div className="flex items-center gap-1 justify-end">
                                        <button
                                          className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                                          onClick={() => { setEditKarte(karte); setKarteDialog(true); }}
                                        ><IconPencil size={14} /></button>
                                        <button
                                          className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                                          onClick={() => setDeleteKarte(karte)}
                                        ><IconTrash size={14} /></button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* KARTEN TAB */}
      {activeTab === 'karten' && (
        <div className="border border-border rounded-2xl overflow-hidden bg-card">
          {filteredKarten.length === 0 ? (
            <div className="px-6 py-12 text-center">
              {suche ? (
                <p className="text-sm text-muted-foreground">Keine Karten für "{suche}" gefunden.</p>
              ) : (
                <EmptyState
                  icon={<IconCards size={48} className="text-muted-foreground" />}
                  text="Noch keine Pokemon-Karten vorhanden"
                  action={<Button size="sm" onClick={() => { setEditKarte(null); setKarteDialog(true); }}><IconPlus size={14} className="mr-1" />Erste Karte hinzufügen</Button>}
                />
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">ID</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Karte</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">Set</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Seltenheit</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden md:table-cell">Typ</th>
                    <th className="px-4 py-3 w-24"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredKarten.map(karte => {
                    const sammlung = sammlungByKarte.get(karte.record_id);
                    return (
                      <tr key={karte.record_id} className="hover:bg-accent/20 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{karte.fields.karten_id ?? '—'}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium truncate max-w-[160px]">{karte.fields.kartenname ?? '—'}</div>
                          {karte.fields.pokemon_name && (
                            <div className="text-xs text-muted-foreground">{karte.fields.pokemon_name}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <span className="text-xs text-muted-foreground truncate max-w-[120px] block">{karte.kartensetName || '—'}</span>
                        </td>
                        <td className="px-4 py-3">
                          {karte.fields.seltenheit ? (
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SELTENHEIT_COLORS[karte.fields.seltenheit.key] ?? 'bg-muted text-muted-foreground'}`}>
                              {karte.fields.seltenheit.label}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          {karte.fields.kartentyp ? (
                            <span className="text-xs bg-muted px-2 py-0.5 rounded-md">{karte.fields.kartentyp.label}</span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1 justify-end">
                            {!sammlung && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                onClick={() => { setPrefilledKarteId(karte.record_id); setEditStatus(null); setStatusDialog(true); }}
                              >
                                <IconPlus size={12} className="mr-0.5 shrink-0" />
                                <span className="hidden sm:inline">Sammeln</span>
                              </Button>
                            )}
                            <button
                              className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                              onClick={() => { setEditKarte(karte); setKarteDialog(true); }}
                            ><IconPencil size={14} /></button>
                            <button
                              className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteKarte(karte)}
                            ><IconTrash size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SAMMLUNG TAB */}
      {activeTab === 'sammlung' && (
        <div className="border border-border rounded-2xl overflow-hidden bg-card">
          {filteredSammlung.length === 0 ? (
            <div className="px-6 py-12 text-center">
              {suche ? (
                <p className="text-sm text-muted-foreground">Keine Einträge für "{suche}" gefunden.</p>
              ) : (
                <EmptyState
                  icon={<IconStack2 size={48} className="text-muted-foreground" />}
                  text="Deine Sammlung ist noch leer"
                  action={<Button size="sm" onClick={() => { setEditStatus(null); setStatusDialog(true); }}><IconPlus size={14} className="mr-1" />Zur Sammlung hinzufügen</Button>}
                />
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Karte</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Anzahl</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Zustand</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">Kaufpreis</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden md:table-cell">Erworben</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground hidden lg:table-cell">Lagerort</th>
                    <th className="px-4 py-3 w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredSammlung.map(s => {
                    const karte = s.fields.karte ? pokemonKartenMap.get(extractRecordId(s.fields.karte) ?? '') : undefined;
                    return (
                      <tr key={s.record_id} className="hover:bg-accent/20 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium truncate max-w-[180px]">
                            {karte?.fields.kartenname ?? s.karteName ?? '—'}
                          </div>
                          {karte?.fields.karten_id && (
                            <div className="text-xs text-muted-foreground font-mono">{karte.fields.karten_id}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-foreground">{s.fields.anzahl ?? '—'}</span>
                        </td>
                        <td className="px-4 py-3">
                          {s.fields.zustand ? (
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ZUSTAND_COLORS[s.fields.zustand.key] ?? 'bg-muted text-muted-foreground'}`}>
                              {s.fields.zustand.label}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          {s.fields.kaufpreis != null ? formatCurrency(s.fields.kaufpreis) : '—'}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">
                          {formatDate(s.fields.erwerbsdatum)}
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground truncate max-w-[120px]">
                          {s.fields.lagerort ?? '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1 justify-end">
                            <button
                              className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                              onClick={() => { setEditStatus(s); setStatusDialog(true); }}
                            ><IconPencil size={14} /></button>
                            <button
                              className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteStatus(s)}
                            ><IconTrash size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Dialogs */}
      <KartensetsDialog
        open={setDialog}
        onClose={() => { setSetDialog(false); setEditSet(null); }}
        onSubmit={async (fields) => {
          if (editSet) {
            await LivingAppsService.updateKartenset(editSet.record_id, fields);
          } else {
            await LivingAppsService.createKartenset(fields);
          }
          fetchAll();
        }}
        defaultValues={editSet?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Kartensets']}
      />

      <PokemonKartenDialog
        open={karteDialog}
        onClose={() => { setKarteDialog(false); setEditKarte(null); setPrefilledSetId(undefined); }}
        onSubmit={async (fields) => {
          if (editKarte) {
            await LivingAppsService.updatePokemonKartenEntry(editKarte.record_id, fields);
          } else {
            await LivingAppsService.createPokemonKartenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={
          editKarte
            ? editKarte.fields
            : prefilledSetId
              ? { kartenset: createRecordUrl(APP_IDS.KARTENSETS, prefilledSetId) }
              : undefined
        }
        kartensetsList={kartensets}
        enablePhotoScan={AI_PHOTO_SCAN['PokemonKarten']}
      />

      <SammlungsstatusDialog
        open={statusDialog}
        onClose={() => { setStatusDialog(false); setEditStatus(null); setPrefilledKarteId(undefined); }}
        onSubmit={async (fields) => {
          if (editStatus) {
            await LivingAppsService.updateSammlungsstatu(editStatus.record_id, fields);
          } else {
            await LivingAppsService.createSammlungsstatu(fields);
          }
          fetchAll();
        }}
        defaultValues={
          editStatus
            ? editStatus.fields
            : prefilledKarteId
              ? { karte: createRecordUrl(APP_IDS.POKEMON_KARTEN, prefilledKarteId) }
              : undefined
        }
        pokemon_kartenList={pokemonKarten}
        enablePhotoScan={AI_PHOTO_SCAN['Sammlungsstatus']}
      />

      <ConfirmDialog
        open={!!deleteSet}
        title="Set löschen"
        description={`Soll "${deleteSet?.fields.set_name ?? 'dieses Set'}" wirklich gelöscht werden?`}
        onConfirm={async () => {
          if (deleteSet) await LivingAppsService.deleteKartenset(deleteSet.record_id);
          setDeleteSet(null);
          fetchAll();
        }}
        onClose={() => setDeleteSet(null)}
      />

      <ConfirmDialog
        open={!!deleteKarte}
        title="Karte löschen"
        description={`Soll "${deleteKarte?.fields.kartenname ?? 'diese Karte'}" wirklich gelöscht werden?`}
        onConfirm={async () => {
          if (deleteKarte) await LivingAppsService.deletePokemonKartenEntry(deleteKarte.record_id);
          setDeleteKarte(null);
          fetchAll();
        }}
        onClose={() => setDeleteKarte(null)}
      />

      <ConfirmDialog
        open={!!deleteStatus}
        title="Sammlungseintrag löschen"
        description="Soll dieser Sammlungseintrag wirklich gelöscht werden?"
        onConfirm={async () => {
          if (deleteStatus) await LivingAppsService.deleteSammlungsstatu(deleteStatus.record_id);
          setDeleteStatus(null);
          fetchAll();
        }}
        onClose={() => setDeleteStatus(null)}
      />
    </div>
  );
}

function EmptyState({ icon, text, action }: { icon: React.ReactNode; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3">
      {icon}
      <p className="text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
