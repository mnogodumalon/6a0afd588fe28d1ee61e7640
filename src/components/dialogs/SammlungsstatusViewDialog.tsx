import type { Sammlungsstatus, PokemonKarten } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function formatDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

interface SammlungsstatusViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Sammlungsstatus | null;
  onEdit: (record: Sammlungsstatus) => void;
  pokemon_kartenList: PokemonKarten[];
}

export function SammlungsstatusViewDialog({ open, onClose, record, onEdit, pokemon_kartenList }: SammlungsstatusViewDialogProps) {
  function getPokemonKartenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return pokemon_kartenList.find(r => r.record_id === id)?.fields.karten_id ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Sammlungsstatus anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Anzahl im Besitz</Label>
            <p className="text-sm">{record.fields.anzahl ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zustand</Label>
            <Badge variant="secondary">{record.fields.zustand?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Erwerbsdatum</Label>
            <p className="text-sm">{formatDate(record.fields.erwerbsdatum)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kaufpreis (EUR)</Label>
            <p className="text-sm">{record.fields.kaufpreis ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Lagerort</Label>
            <p className="text-sm">{record.fields.lagerort ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Notizen</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.notizen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Karte</Label>
            <p className="text-sm">{getPokemonKartenDisplayName(record.fields.karte)}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}