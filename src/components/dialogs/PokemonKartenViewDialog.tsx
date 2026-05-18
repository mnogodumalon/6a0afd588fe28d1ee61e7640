import type { PokemonKarten, Kartensets } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';

interface PokemonKartenViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: PokemonKarten | null;
  onEdit: (record: PokemonKarten) => void;
  kartensetsList: Kartensets[];
}

export function PokemonKartenViewDialog({ open, onClose, record, onEdit, kartensetsList }: PokemonKartenViewDialogProps) {
  function getKartensetsDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return kartensetsList.find(r => r.record_id === id)?.fields.set_name ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pokemon-Karten anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Karten-ID</Label>
            <p className="text-sm">{record.fields.karten_id ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kartenname</Label>
            <p className="text-sm">{record.fields.kartenname ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Pokemon-Name</Label>
            <p className="text-sm">{record.fields.pokemon_name ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kartentyp</Label>
            <Badge variant="secondary">{record.fields.kartentyp?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Seltenheit</Label>
            <Badge variant="secondary">{record.fields.seltenheit?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kartenset</Label>
            <p className="text-sm">{getKartensetsDisplayName(record.fields.kartenset)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Beschreibung</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.beschreibung ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}