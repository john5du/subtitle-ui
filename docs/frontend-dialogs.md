# Frontend dialog conventions

All modal dialogs use `DialogContent` or `AlertDialogContent` with a **size** prop (`sm` | `md` | `lg` | `xl`). Do not invent one-off `max-w-*` / `h-*` frames on individual dialogs unless the shared size tokens truly cannot fit (then update both `frontend/src/components/ui/dialog.tsx` and this doc).

Modal `DialogContent` automatically adapts into a bottom sheet (`max-h-[92dvh]`) on mobile viewports (`< sm`).

Broader UI layout and workspace conventions live in [`frontend-ui.md`](./frontend-ui.md); visual language and tokens live in [`frontend-style-guide.md`](./frontend-style-guide.md).

## Size groups (modals)

| Size | Desktop frame (`sm+`) | Mobile | Use when |
|------|-----------------------|--------|----------|
| **sm** | width `32rem` (max `94vw`); height auto, max `90vh` | bottom sheet, max `92dvh` | Confirmations, simple forms (few fields) |
| **md** | width `42rem`, height `min(40rem, 90vh)` fixed | bottom sheet, max `92dvh` | Search results, archive entry pickers, moderate lists |
| **lg** | width `56rem`, height `min(52rem, 90vh)` fixed | bottom sheet, max `92dvh` | Dense preview tables, batch delete, subtitle text preview |
| **xl** | width `72rem` (max `96vw`); height `min(90vh, 56rem)` fixed | bottom sheet, max `92dvh` | Video playback + subtitle preview (ArtPlayer) |

Tokens live in `dialogSizeClassName` (`frontend/src/components/ui/dialog.tsx`) and are shared by `AlertDialogContent`.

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

```tsx
<DialogContent size="md"> {/* sm | md | lg | xl */}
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

- **Header**: Title only (plus optional help tip). Avoid long explanatory paragraphs directly beneath the title.
- **Body** (`DialogBody`): Required for **md / lg / xl** so content scrolls inside the fixed modal height. Optional for short **sm** forms.
- **Footer** (`DialogFooter` / `AlertDialogFooter`): Fixed at the bottom of the dialog frame.
  - Order: **Cancel / Close (outline) → primary action**.
  - Mobile: stacked with primary on top (`flex-col-reverse`).
  - Desktop: right-aligned row.

## Functional help: exclamation + bubble

Prefer **`DialogTitleWithHelp`** (`frontend/src/components/ui/dialog-title-with-help.tsx`) for standard dialog titles with a help tooltip + `sr-only` description.

Use **`DialogHelpTip`** (`frontend/src/components/ui/dialog-help-tip.tsx`) directly when building a custom header (such as `AlertDialogTitle`).

Use help tips for secondary/explanatory copy (normalization rules, timing offset sign, `.bak` backup behavior). Keep destructive confirmation copy, live errors, and validation messages visible inline in the dialog body.

## Optional slide-over drawer primitive

`DialogDrawerContent` (`size="md" | "lg" | "xl"`) remains available in `frontend/src/components/ui/dialog.tsx` if a future workflow genuinely needs a slide-over drawer. Movie and TV detail views do not use it.

## Checklist for new dialogs

1. Choose **sm / md / lg / xl** and pass `size="…"`.
2. Use shared `DialogHeader`, `DialogBody`, and `DialogFooter` (or `AlertDialog*` equivalents).
3. Keep cancel/close (outline) to the left of the primary CTA on desktop.
4. Use `DialogTitleWithHelp` for optional explanatory tips; keep critical confirmation and error text visible in the body.
5. Do not add one-off width/height overrides on individual dialogs.

## Related files

- `frontend/src/components/ui/dialog.tsx` — size tokens, `DialogContent`, `DialogBody`, `DialogFooter`
- `frontend/src/components/ui/alert-dialog.tsx` — confirmation dialogs
- `frontend/src/components/ui/dialog-help-tip.tsx` & `dialog-title-with-help.tsx` — help bubble components
- `docs/frontend-ui.md` — global navigation, poster wall, full-workspace detail views
