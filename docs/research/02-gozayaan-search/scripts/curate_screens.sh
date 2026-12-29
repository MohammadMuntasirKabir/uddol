#!/usr/bin/env bash
# Reproducible curation of the 12 primary evidence screenshots from the raw Playwright run.
# (Run from the research folder after scripts 01-23 have produced files in screens/.)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p screens raw/screens-extra
# mapping: original capture name -> curated primary name
declare -A MAP=(
  ["13-results-domestic-clean.png"]="01-domestic-results-desktop.png"
  ["05-results-loading-1250ms.png"]="02-domestic-loading-desktop.png"
  ["12-results-filter-1stop.png"]="03-domestic-filter-empty.png"
  ["14-fare-selection-desktop.png"]="04-domestic-fares-desktop.png"
  ["16-after-select-desktop.png"]="05-domestic-booking-review.png"
  ["39-signin-wall-after-booking.png"]="06-login-modal.png"
  ["19-intl-results-desktop.png"]="07-intl-results-desktop.png"
  ["20-intl-fare-selection-desktop.png"]="08-intl-fare-card.png"
  ["24-fare-drawer-policies.png"]="09-intl-fare-policies-drawer.png"
  ["26-results-domestic-mobile.png"]="10-mobile-results.png"
  ["27-filters-mobile.png"]="11-mobile-filters-sheet.png"
  ["28-fare-selection-mobile.png"]="12-mobile-fares.png"
)
for src in "${!MAP[@]}"; do
  if [ -f "screens/$src" ]; then mv "screens/$src" "screens/${MAP[$src]}"; fi
done
# everything else produced by the scripts is supporting evidence
for f in screens/*.png; do
  [ -e "$f" ] || continue
  base="$(basename "$f")"
  keep=0
  for v in "${MAP[@]}"; do [ "$v" = "$base" ] && keep=1; done
  if [ "$keep" -eq 0 ]; then mv "$f" "raw/screens-extra/"; fi
done
echo "Primary screenshots:"; ls screens
