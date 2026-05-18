import { useState, useEffect, useCallback } from 'react';
import type { Kartensets, PokemonKarten, Sammlungsstatus } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { KartensetsDialog } from '@/components/dialogs/KartensetsDialog';
import { PokemonKartenDialog } from '@/components/dialogs/PokemonKartenDialog';
import { SammlungsstatusDialog } from '@/components/dialogs/SammlungsstatusDialog';
import { Button } from '@/components/ui/button';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { IconPlus, IconPencil, IconCheck, IconArrowLeft, IconArrowRight, IconRefresh } from '@tabler/icons-react';

// --- Deep-link param parsing (hash-based routing) ---
function getInitialParams(): { step: number; setId: string | null } {
  const hash = window.location.hash;
  const queryIndex = hash.indexOf('?');
  const search = queryIndex >= 0 ? hash.slice(queryIndex + 1) : '';
  const params = new URLSearchParams(search);
  const step = parseInt(params.get('step') ?? '1', 10) - 1;
  const setId = params.get('setId') ?? null;
  return { step: isNaN(step) ? 0 : Math.max(0, step), setId };
}

const SELTENHEIT_COLORS: Record<string, string> = {
  common: 'bg-gray-100 text-gray-700',
  uncommon: 'bg-green-100 text-green-700',
  rare: 'bg-blue-100 text-blue-700',
  holo_rare: 'bg-purple-100 text-purple-700',
  ultra_rare: 'bg-orange-100 text-orange-700',
  secret_rare: 'bg-yellow-100 text-yellow-800',
  promo: 'bg-pink-100 text-pink-700',
};

const WIZARD_STEPS = [
  { label: 'Set auswählen' },
  { label: 'Karten erfassen' },
  { label: 'Zusammenfassung' },
];

export default function SammlungsErfassungPage() {
  const initialParams = getInitialParams();

  const [currentStep, setCurrentStep] = useState(initialParams.setId ? 1 : initialParams.step);
  const [kartensets, setKartensets] = useState<Kartensets[]>([]);
  const [pokemonKarten, setPokemonKarten] = useState<PokemonKarten[]>([]);
  const [sammlungsstatus, setSammlungsstatus] = useState<Sammlungsstatus[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string | null>(initialParams.setId);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [step2Loading, setStep2Loading] = useState(false);

  // Dialog states
  const [newSetDialogOpen, setNewSetDialogOpen] = useState(false);
  const [newKarteDialogOpen, setNewKarteDialogOpen] = useState(false);
  const [sammlungDialogOpen, setSammlungDialogOpen] = useState(false);
  const [sammlungDialogKarteId, setSammlungDialogKarteId] = useState<string | null>(null);
  const [sammlungDialogEdit, setSammlungDialogEdit] = useState<Sammlungsstatus | null>(null);

  // Track actions in this session
  const [addedCount, setAddedCount] = useState(0);
  const [updatedCount, setUpdatedCount] = useState(0);

  const fetchAll = useCallback(async () => {
    try {
      const [ks, pk, ss] = await Promise.all([
        LivingAppsService.getKartensets(),
        LivingAppsService.getPokemonKarten(),
        LivingAppsService.getSammlungsstatus(),
      ]);
      setKartensets(ks);
      setPokemonKarten(pk);
      setSammlungsstatus(ss);
    } catch (err) {
      setLoadError(err instanceof Error ? err : new Error(String(err)));
    }
  }, []);

  const fetchSammlungsstatus = useCallback(async () => {
    setStep2Loading(true);
    try {
      const ss = await LivingAppsService.getSammlungsstatus();
      setSammlungsstatus(ss);
    } catch {
      // silent refresh
    } finally {
      setStep2Loading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchAll().finally(() => setLoading(false));
  }, [fetchAll]);

  // Sync URL params when step or setId changes
  useEffect(() => {
    const hash = window.location.hash;
    const pathPart = hash.split('?')[0] ?? '#/intents/sammlungs-erfassung';
    const params = new URLSearchParams();
    if (currentStep > 0) params.set('step', String(currentStep + 1));
    if (selectedSetId) params.set('setId', selectedSetId);
    const query = params.toString();
    window.location.replace(pathPart + (query ? '?' + query : ''));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, selectedSetId]);

  const selectedSet = selectedSetId ? kartensets.find(k => k.record_id === selectedSetId) ?? null : null;

  const kartenImSet = selectedSetId
    ? pokemonKarten.filter(k => extractRecordId(k.fields.kartenset) === selectedSetId)
    : [];

  const sammlungByKarte = new Map<string, Sammlungsstatus>();
  for (const s of sammlungsstatus) {
    const karteId = extractRecordId(s.fields.karte);
    if (karteId) sammlungByKarte.set(karteId, s);
  }

  const kartenInSammlung = kartenImSet.filter(k => sammlungByKarte.has(k.record_id)).length;

  const totalKaufpreis = kartenImSet.reduce((sum, k) => {
    const entry = sammlungByKarte.get(k.record_id);
    return sum + (entry?.fields.kaufpreis ?? 0);
  }, 0);

  const progressPercent = kartenImSet.length > 0
    ? Math.round((kartenInSammlung / kartenImSet.length) * 100)
    : 0;

  // Step 1: Set selection
  const handleSelectSet = (id: string) => {
    setSelectedSetId(id);
    setAddedCount(0);
    setUpdatedCount(0);
    setCurrentStep(1);
  };

  // Open sammlung dialog for adding
  const openAddSammlung = (karteId: string) => {
    setSammlungDialogKarteId(karteId);
    setSammlungDialogEdit(null);
    setSammlungDialogOpen(true);
  };

  // Open sammlung dialog for editing
  const openEditSammlung = (_karteId: string, existing: Sammlungsstatus) => {
    setSammlungDialogEdit(existing);
    setSammlungDialogOpen(true);
  };

  const handleSammlungSubmit = async (fields: Sammlungsstatus['fields']) => {
    if (sammlungDialogEdit) {
      await LivingAppsService.updateSammlungsstatu(sammlungDialogEdit.record_id, fields);
      setUpdatedCount(c => c + 1);
    } else {
      await LivingAppsService.createSammlungsstatu(fields);
      setAddedCount(c => c + 1);
    }
    await fetchSammlungsstatus();
  };

  return (
    <div className="p-4 sm:p-6">
      <IntentWizardShell
        title="Sammlung erfassen"
        subtitle="Füge Karten aus einem Pokémon-Set zu deiner Sammlung hinzu"
        steps={WIZARD_STEPS}
        currentStep={currentStep + 1}
        onStepChange={(s) => setCurrentStep(s - 1)}
        loading={loading}
        error={loadError}
        onRetry={() => {
          setLoadError(null);
          setLoading(true);
          fetchAll().finally(() => setLoading(false));
        }}
      >
        {/* STEP 1: Set auswählen */}
        {currentStep === 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Welches Set möchtest du erfassen?</h2>
            <EntitySelectStep
              items={kartensets.map(ks => ({
                id: ks.record_id,
                title: ks.fields.set_name ?? '(Unbekanntes Set)',
                subtitle: [ks.fields.set_code, ks.fields.erscheinungsjahr ? String(ks.fields.erscheinungsjahr) : '']
                  .filter(Boolean).join(' · '),
                stats: [{ label: 'Karten im Set', value: ks.fields.anzahl_karten ?? '?' }],
              }))}
              onSelect={handleSelectSet}
              searchPlaceholder="Set suchen..."
              emptyText="Noch keine Sets vorhanden. Erstelle dein erstes Set."
              createLabel="Neues Set anlegen"
              onCreateNew={() => setNewSetDialogOpen(true)}
              createDialog={
                <KartensetsDialog
                  open={newSetDialogOpen}
                  onClose={() => setNewSetDialogOpen(false)}
                  onSubmit={async (fields) => {
                    const result = await LivingAppsService.createKartenset(fields) as Record<string, unknown>;
                    await fetchAll();
                    // Auto-select newly created set
                    const entries = Object.entries(result);
                    if (entries.length > 0) {
                      const newId = entries[0][0];
                      if (newId) {
                        setNewSetDialogOpen(false);
                        handleSelectSet(newId);
                      }
                    }
                  }}
                  enablePhotoScan={AI_PHOTO_SCAN['Kartensets']}
                  enablePhotoLocation={AI_PHOTO_LOCATION['Kartensets']}
                />
              }
            />
          </div>
        )}

        {/* STEP 2: Karten erfassen */}
        {currentStep === 1 && selectedSet && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">
              Karten in {selectedSet.fields.set_name ?? 'diesem Set'}
            </h2>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {kartenInSammlung} von {kartenImSet.length} Karten erfasst
                </span>
                <span className="font-medium text-foreground">{progressPercent}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Card list */}
            {step2Loading && (
              <div className="text-center py-4 text-sm text-muted-foreground flex items-center justify-center gap-2">
                <IconRefresh size={16} className="animate-spin" />
                Aktualisiere...
              </div>
            )}

            {kartenImSet.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p className="text-sm">Keine Karten in diesem Set gefunden.</p>
                <p className="text-xs mt-1">Füge zuerst Karten für dieses Set hinzu.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {kartenImSet.map(karte => {
                  const inSammlung = sammlungByKarte.get(karte.record_id);
                  const seltenheitKey = karte.fields.seltenheit?.key ?? '';
                  const seltenheitLabel = karte.fields.seltenheit?.label ?? '';
                  const kartentypLabel = karte.fields.kartentyp?.label ?? '';

                  return (
                    <div
                      key={karte.record_id}
                      className="p-4 rounded-xl border bg-card overflow-hidden"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {karte.fields.karten_id && (
                              <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded shrink-0">
                                {karte.fields.karten_id}
                              </span>
                            )}
                            <span className="font-medium text-sm truncate">
                              {karte.fields.kartenname ?? '(Unbekannte Karte)'}
                            </span>
                          </div>
                          {karte.fields.pokemon_name && (
                            <p className="text-xs text-muted-foreground truncate">{karte.fields.pokemon_name}</p>
                          )}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {seltenheitKey && (
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${SELTENHEIT_COLORS[seltenheitKey] ?? 'bg-muted text-muted-foreground'}`}>
                                {seltenheitLabel}
                              </span>
                            )}
                            {kartentypLabel && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                {kartentypLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col items-end gap-1.5">
                          {inSammlung ? (
                            <>
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                                <IconCheck size={11} stroke={2.5} />
                                In Sammlung
                              </span>
                              {(inSammlung.fields.anzahl !== undefined || inSammlung.fields.zustand) && (
                                <span className="text-xs text-muted-foreground">
                                  {inSammlung.fields.anzahl !== undefined ? `${inSammlung.fields.anzahl}x` : ''}
                                  {inSammlung.fields.anzahl !== undefined && inSammlung.fields.zustand ? ' · ' : ''}
                                  {inSammlung.fields.zustand?.label ?? ''}
                                </span>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1"
                                onClick={() => openEditSammlung(karte.record_id, inSammlung)}
                              >
                                <IconPencil size={12} stroke={2} />
                                Bearbeiten
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              className="h-8 text-xs gap-1"
                              onClick={() => openAddSammlung(karte.record_id)}
                            >
                              <IconPlus size={13} stroke={2} />
                              Zur Sammlung hinzufügen
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add new card button */}
            <div className="pt-2">
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={() => setNewKarteDialogOpen(true)}
              >
                <IconPlus size={16} />
                Neue Karte hinzufügen
              </Button>
            </div>

            {/* Nav buttons */}
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                onClick={() => setCurrentStep(0)}
                className="gap-2"
              >
                <IconArrowLeft size={16} />
                Zurück
              </Button>
              <Button
                onClick={() => setCurrentStep(2)}
                className="gap-2"
              >
                Abschließen
                <IconArrowRight size={16} />
              </Button>
            </div>

            {/* Dialogs */}
            <PokemonKartenDialog
              open={newKarteDialogOpen}
              onClose={() => setNewKarteDialogOpen(false)}
              onSubmit={async (fields: PokemonKarten['fields']) => {
                await LivingAppsService.createPokemonKartenEntry(fields);
                await fetchAll();
              }}
              defaultValues={selectedSetId ? { kartenset: createRecordUrl(APP_IDS.KARTENSETS, selectedSetId) } : undefined}
              kartensetsList={kartensets}
              enablePhotoScan={AI_PHOTO_SCAN['PokemonKarten']}
              enablePhotoLocation={AI_PHOTO_LOCATION['PokemonKarten']}
            />

            <SammlungsstatusDialog
              open={sammlungDialogOpen}
              onClose={() => {
                setSammlungDialogOpen(false);
                setSammlungDialogEdit(null);
                setSammlungDialogKarteId(null);
              }}
              onSubmit={handleSammlungSubmit}
              defaultValues={
                sammlungDialogEdit
                  ? { ...sammlungDialogEdit.fields }
                  : sammlungDialogKarteId
                    ? { karte: createRecordUrl(APP_IDS.POKEMON_KARTEN, sammlungDialogKarteId) }
                    : undefined
              }
              pokemon_kartenList={pokemonKarten}
              enablePhotoScan={AI_PHOTO_SCAN['Sammlungsstatus']}
              enablePhotoLocation={AI_PHOTO_LOCATION['Sammlungsstatus']}
            />
          </div>
        )}

        {/* STEP 3: Zusammenfassung */}
        {currentStep === 2 && selectedSet && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Erfassung abgeschlossen</h2>

            {/* Summary card */}
            <div className="rounded-2xl border bg-card p-6 space-y-5 overflow-hidden">
              <div>
                <h3 className="font-semibold text-base truncate">
                  {selectedSet.fields.set_name ?? '(Unbekanntes Set)'}
                </h3>
                {selectedSet.fields.set_code && (
                  <p className="text-sm text-muted-foreground font-mono">{selectedSet.fields.set_code}</p>
                )}
              </div>

              {/* Progress summary */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Karten erfasst</span>
                  <span className="font-semibold">
                    {kartenInSammlung} / {kartenImSet.length}
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground text-right">{progressPercent}% vollständig</p>
              </div>

              {/* Purchase value */}
              <div className="flex items-center justify-between text-sm py-2 border-t">
                <span className="text-muted-foreground">Gesamtwert (Kaufpreise)</span>
                <span className="font-semibold">
                  {totalKaufpreis > 0
                    ? `${totalKaufpreis.toFixed(2).replace('.', ',')} €`
                    : '—'}
                </span>
              </div>

              {/* Actions summary */}
              <div className="space-y-2 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Diese Sitzung
                </p>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-sm">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${addedCount > 0 ? 'bg-green-100' : 'bg-muted'}`}>
                      <IconCheck size={12} stroke={2.5} className={addedCount > 0 ? 'text-green-700' : 'text-muted-foreground'} />
                    </span>
                    <span>
                      <span className="font-medium">{addedCount}</span>
                      {' '}Karte{addedCount !== 1 ? 'n' : ''} hinzugefügt
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${updatedCount > 0 ? 'bg-blue-100' : 'bg-muted'}`}>
                      <IconPencil size={11} stroke={2} className={updatedCount > 0 ? 'text-blue-700' : 'text-muted-foreground'} />
                    </span>
                    <span>
                      <span className="font-medium">{updatedCount}</span>
                      {' '}Eintrag{updatedCount !== 1 ? 'e' : ''} aktualisiert
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="outline"
                className="flex-1 gap-2"
                onClick={() => {
                  setSelectedSetId(null);
                  setAddedCount(0);
                  setUpdatedCount(0);
                  setCurrentStep(0);
                }}
              >
                <IconRefresh size={16} />
                Weiteres Set erfassen
              </Button>
              <Button
                className="flex-1 gap-2"
                onClick={() => { window.location.hash = '#/'; }}
              >
                Zum Dashboard
                <IconArrowRight size={16} />
              </Button>
            </div>
          </div>
        )}

        {/* Fallback if step 2 or 3 but no set selected */}
        {(currentStep === 1 || currentStep === 2) && !selectedSet && (
          <div className="text-center py-12">
            <p className="text-sm text-muted-foreground mb-4">Kein Set ausgewählt.</p>
            <Button variant="outline" onClick={() => setCurrentStep(0)} className="gap-2">
              <IconArrowLeft size={16} />
              Zurück zur Set-Auswahl
            </Button>
          </div>
        )}
      </IntentWizardShell>
    </div>
  );
}
