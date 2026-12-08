#!/usr/bin/env bash
#
# Reproducible build for the FORGE brand artwork set.
#
#   assets/branding/forge-brand-artwork.png   primary artwork, 1536 x 1536
#   assets/branding/forge-readme-banner.png   README banner,   2048 x 1024
#   assets/branding/forge-social-preview.png  social preview,  1280 x 640
#
# The primary artwork is generated imagery. The banner and social preview are
# composited from it here so that:
#
#   - the typography is the approved Geist family, rendered from the same TTF
#     files the application ships, rather than synthesised by an image model;
#   - the two derived assets are provably the same composition at two sizes,
#     which is what "visual consistency" has to mean if it is to be checkable.
#
# Requires: ImageMagick 6 (convert, identify) and the Geist package already
# installed in the workspace's node_modules.
#
# Usage:  ./assets/branding/build-brand-assets.sh
#
set -euo pipefail

cd "$(dirname "$0")/../.."          # repository root
OUT="assets/branding"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

fail() { printf 'build failed: %s\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------------------
# Inputs
# ---------------------------------------------------------------------------

# The generated master. `_master/forge-brand-master-raw.png` is the untouched
# model output, kept so the artwork can be re-derived without regenerating it.
RAW="$OUT/_master/forge-brand-master-raw.png"

GEIST_SANS="$(ls -d node_modules/.pnpm/geist@*/node_modules/geist/dist/fonts/geist-sans | head -1)"
GEIST_MONO="$(ls -d node_modules/.pnpm/geist@*/node_modules/geist/dist/fonts/geist-mono | head -1)"

F_SANS_BLACK="$GEIST_SANS/Geist-Black.ttf"
F_SANS_REG="$GEIST_SANS/Geist-Regular.ttf"
F_MONO_REG="$GEIST_MONO/GeistMono-Regular.ttf"

for f in "$RAW" "$F_SANS_BLACK" "$F_SANS_REG" "$F_MONO_REG"; do
  [ -f "$f" ] || fail "missing required input: $f"
done

# ---------------------------------------------------------------------------
# 1. Clean the master
#
# The model's output carries a faint blueprint grid across the field plus four
# corner registration crosses. Both are too busy at README scale and compete
# with the object.
#
# The black point is lifted only as far as it must be. Measured behaviour of
# the source: the blueprint grid and its intersections sit at about 9%
# luminance, while the measured construction drawing strokes sit above 25%.
# 12% therefore erases the grid completely (mean luminance of a field patch
# drops to exactly 0) while the dashed guide lines and dimension marks survive
# intact. 15% and above start thinning those lines; 8% leaves the grid.
# ---------------------------------------------------------------------------

LEVEL=12
convert "$RAW" -level ${LEVEL}%,100% "$WORK/master.png"

# The field must be genuinely black, not merely dark, or the grid will show at
# some viewing brightness. Sample four field patches away from the object.
for xy in "1200+120" "120+1120" "1330+1200" "130+120"; do
  m=$(convert "$WORK/master.png" -crop 160x160+${xy} +repage -format '%[fx:mean]' info:)
  awk -v m="$m" -v xy="$xy" 'BEGIN {
    if (m + 0 > 0.002) { printf "field patch %s is not clean: mean %.4f\n", xy, m > "/dev/stderr"; exit 1 }
  }'
done

# ---------------------------------------------------------------------------
# 2. Primary artwork
#
# The master's object occupies 1074 x 918 at +225+290, i.e. centred within a
# few pixels. The full frame is kept: it is the generated composition and
# carries deliberate negative space. Only the noise is removed and the image is
# resampled to the delivered size.
# ---------------------------------------------------------------------------

convert "$WORK/master.png" \
  -resize 1536x1536 \
  -unsharp 0x0.55+0.45+0.015 \
  -depth 8 -strip "$OUT/forge-brand-artwork.png"

# ---------------------------------------------------------------------------
# 3. Typographic helpers
# ---------------------------------------------------------------------------

# text_png <out> <font> <pointsize> <fill> <kerning> <text>
text_png() {
  convert -background none -fill "$4" -font "$2" -pointsize "$3" \
    -kerning "$5" label:"$6" -strip "$1"
}

width_of()  { identify -format '%w' "$1"; }
height_of() { identify -format '%h' "$1"; }

# ---------------------------------------------------------------------------
# 4. Banner and social preview
#
# Both are 2:1. One composition function serves both, with every dimension
# expressed as a fraction of the 2048-wide reference, so the two sizes cannot
# drift apart. Widths are asserted: if the tagline would run into the artwork,
# the build fails rather than shipping a collision.
# ---------------------------------------------------------------------------

compose() {
  local W="$1" H="$2" out="$3" theme="$4"
  local s; s=$(awk -v w="$W" 'BEGIN { printf "%.6f", w / 2048 }')
  px() { awk -v v="$1" -v s="$s" 'BEGIN { printf "%d", v * s + 0.5 }'; }

  # Two themes, deliberately black-and-white in both. The light theme is not a
  # mechanical inversion of the dark one: the artwork is re-tuned (gamma and a
  # light sharpen) because the fine construction lines lose their weight when
  # the field becomes white, and the type colours are chosen against white
  # rather than derived.
  local ink ink2 mute rule field
  local -a art_filter
  if [ "$theme" = "light" ]; then
    field="#FFFFFF"
    ink="#0A0A0A";  ink2="#262628"; mute="#6B6B70"; rule="#D4D4D8"
    art_filter=(-channel RGB -negate +channel -level 0%,88% -gamma 1.30 -unsharp 0x0.7+0.65+0)
  else
    field="#000000"
    ink="#F5F5F2";  ink2="#D2D2CE"; mute="#8A8A90"; rule="#303035"
    art_filter=()           # dark theme uses the master as generated
  fi

  local pad;  pad=$(px 128)
  local art;  art=$(px 772)
  local gut;  gut=$(px 64)

  # Widest the type column may be before it touches the artwork.
  local col_max=$(( W - pad - art - gut - pad ))

  text_png "$WORK/wordmark.png" "$F_SANS_BLACK" "$(px 236)" "$ink"    "$(px 2)"   "FORGE"
  text_png "$WORK/tagline.png"  "$F_SANS_REG"   "$(px 44)"  "$ink2"   "$(px 0)"   "From an idea to an engineered product."
  text_png "$WORK/kicker.png"   "$F_MONO_REG"   "$(px 26)"  "$mute"   "$(px 5.0)" "OPEN-SOURCE  SOFTWARE ENGINEERING PLATFORM"

  local ww wh tw th kw kh
  ww=$(width_of "$WORK/wordmark.png"); wh=$(height_of "$WORK/wordmark.png")
  tw=$(width_of "$WORK/tagline.png");  th=$(height_of "$WORK/tagline.png")
  kw=$(width_of "$WORK/kicker.png");   kh=$(height_of "$WORK/kicker.png")

  # Hard gate: nothing in the column may overflow into the artwork panel.
  local widest=$ww
  [ "$tw" -gt "$widest" ] && widest=$tw
  [ "$kw" -gt "$widest" ] && widest=$kw
  [ "$widest" -le "$col_max" ] \
    || fail "type column overflows: ${widest}px content in ${col_max}px column ($out)"

  # --- vertical rhythm -----------------------------------------------------
  local gap_rule gap_tag gap_kick
  gap_rule=$(px 48)     # wordmark baseline -> hairline
  gap_tag=$(px 50)      # hairline -> tagline
  gap_kick=$(px 92)     # tagline -> kicker

  local total=$(( wh + gap_rule + 1 + gap_tag + th + gap_kick + kh ))
  local top=$(( (H - total) / 2 ))

  local y_word=$top
  local y_rule=$(( y_word + wh + gap_rule ))
  local y_tag=$(( y_rule + 1 + gap_tag ))
  local y_kick=$(( y_tag + th + gap_kick ))

  # The rule spans the tagline, tying the two together and echoing the
  # dimension lines in the artwork.
  local rule_w=$(( tw ))

  local art_x=$(( W - pad - art ))
  local art_y=$(( (H - art) / 2 ))

  # Artwork panel: square crop around the object, then downsampled.
  convert -size ${W}x${H} "xc:${field}" \
    \( "$WORK/master.png" -crop 1240x1240+142+129 +repage -resize ${art}x${art} \
       "${art_filter[@]}" \) \
      -geometry +${art_x}+${art_y} -composite \
    -fill "$rule" -draw "rectangle ${pad},${y_rule} $((pad + rule_w)),${y_rule}" \
    "$WORK/wordmark.png" -geometry +${pad}+${y_word} -composite \
    "$WORK/tagline.png"  -geometry +${pad}+${y_tag}  -composite \
    "$WORK/kicker.png"   -geometry +${pad}+${y_kick} -composite \
    -depth 8 -strip "$out"

  # --- assertions ----------------------------------------------------------
  local got; got=$(identify -format '%wx%h' "$out")
  [ "$got" = "${W}x${H}" ] || fail "wrong size for $out: $got (wanted ${W}x${H})"

  # Type must sit inside the canvas with the intended margin.
  [ "$y_kick" -ge 0 ] || fail "type block starts above the canvas ($out)"
  [ "$((y_kick + kh))" -le "$H" ] || fail "type block overruns the canvas ($out)"

  printf '  %-26s %-10s type column %d/%d px, art %dpx\n' \
    "$(basename "$out")" "${W}x${H}" "$widest" "$col_max" "$art"
}

printf 'building:\n'
compose 2048 1024 "$OUT/forge-readme-banner.png"       dark
compose 1280  640 "$OUT/forge-social-preview.png"      dark
compose 2048 1024 "$OUT/forge-readme-banner-light.png" light

# ---------------------------------------------------------------------------
# 5. Report
# ---------------------------------------------------------------------------

echo
for f in "$OUT/forge-brand-artwork.png" "$OUT/forge-readme-banner.png" \
         "$OUT/forge-readme-banner-light.png" "$OUT/forge-social-preview.png"; do
  printf '%-44s %-11s %s\n' "$(basename "$f")" \
    "$(identify -format '%wx%h' "$f")" "$(du -h "$f" | cut -f1)"
done
