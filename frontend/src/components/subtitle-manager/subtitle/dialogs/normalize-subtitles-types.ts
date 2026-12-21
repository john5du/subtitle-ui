export type NormalizeDialogScope =
  | { kind: "video"; videoId: string }
  | { kind: "season"; path?: string; key?: string; season: number };

export interface NormalizeSubtitlesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: NormalizeDialogScope | null;
  onApplied?: () => Promise<void> | void;
}
