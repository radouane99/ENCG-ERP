---
name: ui-motion
description: >-
  Tasteful, accessible UI animation and visual polish guidelines for ENCG ERP (Royal Fassi
  Zellige theme, micro-interactions, modal/tab transitions, comboboxes, and reduced-motion
  safety). Use when polishing dashboards, modals, forms, or landing/error pages.
---

# ENCG ERP UI Motion & Visual Polish Guide

## 1. Brand Visual Tokens (ENCG Fès — USMBA)
- **Primary Institutional Navy**: `#0c2340` / `#13325b`
- **Royal Gold Accent**: `#c59b27` / Tailwind `amber-400`–`amber-500`
- **Semantic Status**: `emerald` (approved/active), `amber`/`orange` (pending/complement), `sky`/`indigo` (in-progress/phase 2), `rose` (rejected/overdue).
- **Signature Accent**: `ZelligeFrieze` top strip on key modals, cards, and standalone pages (`404`, public check-in, headers).

## 2. Micro-Interactions That Feel Fast & Professional
- **Buttons**: `transition-all duration-150 active:scale-[0.98]` for crisp tactile feedback without layout shift.
- **Cards**: `transition-colors duration-200 hover:border-amber-400/70` + `border-t-4` semantic top accents on KPI cards.
- **Modals & Popovers**: `animate-in fade-in zoom-in-95 duration-150` on modal dialogs; `backdrop-blur-sm bg-slate-950/60` on overlays.
- **Live Sync Indicators**: Subtle `animate-pulse` dot (`w-1.5 h-1.5 rounded-full bg-emerald-400`) for active 5s/15s real-time polling badges.

## 3. Combobox & Form Consistency
- Prefer `ClubSelect` (searchable, icon-equipped, badge counts, `Escape` to close) over raw browser `<select>` elements in filter bars and modern modals.
- Always provide clear inline loading states (`Enregistrement...`, `disabled:opacity-50`) and deduplicated Sonner toasts (`{ id: '...' }`).

## 4. Performance & Accessibility Rules
- Animate only GPU-composited properties (`transform`, `opacity`, `border-color`, `background-color`).
- Keep durations short (`150ms`–`250ms`); avoid heavy infinite animations on large tables or mobile views.
- Respect `prefers-reduced-motion` and maintain 4.5:1 text contrast in both light and dark modes.
