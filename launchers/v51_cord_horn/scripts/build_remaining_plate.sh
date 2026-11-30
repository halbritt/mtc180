#!/bin/bash
# Rebuild a plate for the H2S: the settings template, the Bambu Studio project and the sliced file.
# Bambu Studio itself does the slicing, in the headless GUI job the 3d-printing repository provides.
#
#   build_remaining_plate.sh [STAR [STEM [SLOTS [COLOURS]]]]
#
# STAR is the model in this launcher's cad/, STEM the name of its exported project (in its exports/), SLOTS the AMS
# slots in print order.
# COLOURS, where given, are the colours those slots must carry when a part's design colour is not the template's.
# With no arguments it builds the plate of every part but the arm.
set -euo pipefail
# This launcher's directory, launchers/v51_cord_horn: the plate's model, template, exports and checker are all in it.
launcher=$(cd "$(dirname "$0")/.." && pwd)
skill=${BAMBU_STUDIO_AI:-$HOME/git/bambu-studio-ai}
printing=${PRINTING_SCRIPTS:-$HOME/git/3d-printing/scripts}
star=${1:-print_remaining_plate.star}
stem=${2:-mtc180_remaining_plate_h2s}
slots=${3:-2,3,4,1}
colours=${4:-}

"$skill/.venv/bin/python" "$launcher/scripts/make_plate_template.py"
cadpole test "$launcher/cad/$star" 2>&1 | grep -E '^(PASS|FAIL)|passed'
cadpole export --run-exports --out-dir "$launcher/exports" "$launcher/cad/$star" 2>&1 | grep -E '^wrote|^warning|^error' || true

# The GUI job drives Bambu Studio's windows and now and then loses a race with one of them, so try it a few
# times, each in a fresh directory.
base=$(mktemp -d "$HOME/.cache/mtc180-plate-job.XXXXXXXX")
trap 'rm -rf -- "$base"' EXIT
sliced=
for attempt in 1 2 3; do
    job="$base/$attempt"
    mkdir "$job"
    cp "$launcher/exports/$stem.3mf" "$job/Tuned.3mf"
    if (cd "$job" && "$printing/studio-job" "$printing/studio-export" "$stem"); then
        sliced="$job/$stem.gcode.3mf"
        break
    fi
    echo "Bambu Studio job attempt $attempt failed" >&2
done
[[ -n "$sliced" ]] || { echo 'Bambu Studio did not slice the plate.' >&2; exit 1; }
cp "$sliced" "$launcher/exports/$stem.gcode.3mf"
python3 "$launcher/scripts/check_sliced_plate.py" --slots "$slots" ${colours:+--colours "$colours"} "$launcher/exports/$stem.gcode.3mf"
