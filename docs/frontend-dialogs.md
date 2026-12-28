# Frontend dialog conventions

All modal dialogs use `DialogContent` or `AlertDialogContent` with a **size** prop (`sm` | `md` | `lg` | `xl`). Do not invent one-off `max-w-*` / `h-*` frames on individual dialogs unless the shared size tokens truly cannot fit (then update both `frontend/src/components/ui/dialog-content.svelte` and this doc).

Modal `DialogContent` automatically adapts into a bottom sheet (`max-h-[92dvh]`) on mobile viewports (`< sm`).

Broader UI layout and workspace conventions live in [`frontend-ui.md`](./frontend-ui.md); visual language and tokens live in [`frontend-style-guide.md`](./frontend-style-guide.md).

## Size groups (modals)

| Size | Desktop frame (`sm+`) | Mobile | Use when |
|------|-----------------------|--------|----------|
| **sm** | width `32rem` (max `94vw`); height auto, max `90vh` | bottom sheet, max `92dvh` | Confirmations, simple forms (few fields) |
| **md** | width `42rem`, height `min(40rem, 90vh)` fixed | bottom sheet, max `92dvh` | Search results, archive entry pickers, moderate lists |
| **lg** | width `56rem`, height `min(52rem, 90vh)` fixed | bottom sheet, max `92dvh` | Dense preview tables, batch delete, subtitle text preview |
| **xl** | width `72rem` (max `96vw`); height `min(90vh, 56rem)` fixed | bottom sheet, max `92dvh` | Video playback + subtitle preview (ArtPlayer) |

Tokens live in `dialog-content.svelte` / `alert-dialog-content.svelte` (`dialogSizeClassName`), shared by `AlertDialogContent`.

### Active modal inventory

**sm — confirm / simple form**

- Delete subtitle (`AlertDialog`)
- Replace subtitle (`AlertDialog` + help tip for `.bak` backup note)
- Clear logs confirm (`AlertDialog`)
- Sign out confirm (`AlertDialog`)
- Batch delete confirm (`AlertDialog`)
- Upload subtitle label form
- Convert SRT to ASS
- Timing offset
- Subtitle source detail

**md — search / pick**

- SubHD subtitle search & download
- Archive entry picker (`.zip` / `.7z` / `.rar`)

**lg — dense workspace modal**

- Normalize subtitle filenames preview & apply
- TV batch delete subtitles
- Subtitle text preview

**xl — media preview**

- Video + subtitle playback preview (ArtPlayer; Jellyfin stream proxy; entry hidden when Jellyfin is disabled)

*(Note: Movie detail, TV detail, TV season batch matching, and Overview operation logs are full-workspace views rather than modals.)*

## Layout structure

```svelte
<DialogContent size="md"> <!-- sm | md | lg | xl -->
  <DialogHeader>
    <DialogTitleWithHelp title={title} help={help} />
  </DialogHeader>

  <DialogBody>
    {/* scrollable / flex-1 content for md / lg / xl */}
  </DialogBody>

  <DialogFooter>
    <Button variant="outline">Cancel / Close</Button>
    <Button>Primary</Button>
  </DialogFooter>
</DialogContent>
```

- **One frame per dialog**: The dialog owns the rounded border and shadow. Do not nest `surface-panel` cards or framed empty/loading states. Group fields with spacing and separate list rows with hairlines. Keep control outlines, focus rings, and warning/error treatments.
- **Header**: Title, optional help tip, and short context such as the filename and encoding. Keep the full filename available via `title` when truncating. Avoid long explanatory paragraphs.
  - `AlertDialogHeader` shares the `DialogHeader` frame. Use a bare 16px icon with a 10px gap before the title. Destructive confirmations use `text-destructive-muted`.
- **Body** (`DialogBody`): Required for **md / lg / xl** so content scrolls inside the fixed modal height. Optional for short **sm** forms. Use one scroll viewport: the body for plain text, or a `ScrollArea` for lists with a fixed toolbar. Tables inside that viewport use `containerClass="overflow-visible rounded-none border-0"` so their headers stick to the viewport.
- **Footer** (`DialogFooter` / `AlertDialogFooter`): Fixed at the bottom of the dialog frame.
  - Order: **Cancel / Close (outline) → primary action**.
  - Use a right-aligned row, including on mobile. Allow wrapping for longer translated labels and reserve the bottom safe area. The download fallback section keeps its custom layout.

## File lists on narrow screens

- Below `sm`, stack the current and proposed names in each normalization row. In batch delete, put the episode and language above the subtitle filename.
- Keep the selection count and select-all control visible. The season menu adds files to the current selection and only appears when selecting a season differs from selecting everything. Deletion still requires a separate confirmation.

## Functional help: exclamation + bubble

Prefer **`DialogTitleWithHelp`** (`frontend/src/components/ui/dialog-title-with-help.svelte`) for standard dialog titles with a help tooltip + `sr-only` description.

Use **`DialogHelpTip`** (`frontend/src/components/ui/dialog-help-tip.svelte`) directly when building a custom header (such as `AlertDialogTitle`).

Use help tips for secondary/explanatory copy (normalization rules, timing offset sign, `.bak` backup behavior). Keep destructive confirmation copy, live errors, and validation messages visible inline in the dialog body.

## Checklist for new dialogs

1. Choose **sm / md / lg / xl** and pass `size="…"`.
2. Use shared `DialogHeader`, `DialogBody`, and `DialogFooter` (or `AlertDialog*` equivalents).
3. Keep cancel/close (outline) to the left of the primary CTA on desktop.
4. Use `DialogTitleWithHelp` for optional explanatory tips; keep critical confirmation and error text visible in the body.
5. Do not add one-off width/height overrides on individual dialogs.

## Related files

- `frontend/src/components/ui/dialog.ts` + `dialog-content.svelte` — size tokens, `DialogContent`, `DialogBody`, `DialogFooter`
- `frontend/src/components/ui/alert-dialog.ts` — confirmation dialogs
- `frontend/src/components/ui/dialog-help-tip.svelte` & `dialog-title-with-help.svelte` — help bubble components
- `docs/frontend-ui.md` — global navigation, poster wall, full-workspace detail views
