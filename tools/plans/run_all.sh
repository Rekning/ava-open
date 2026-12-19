#!/bin/bash
# run_all.sh <folder of the Stage 4 drawings> <output folder>
set -e
S="$1"; O="$2"; W="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"
plan(){ python3 -I "$W/build_plan.py" "$1" "$O/$2" "$W/$3" | head -1; }
A1="$(ls "$S"/'House Type A'/*21-*.pdf)"; A2="$(ls "$S"/'House Type A'/*22-*.pdf)"
B1="$(ls "$S"/'House Type B'/*51-*.pdf)"; B2="$(ls "$S"/'House Type B'/*52-*.pdf)"
H1="$(ls "$S"/'House Type B(H)'/*Rev\ H-A1-111-*.pdf)"; H2="$(ls "$S"/'House Type B(H)'/*112-*.pdf)"
plan "$A1" chancel-house-ground cfg-A-ground.json; plan "$A2" chancel-house-first cfg-A-first.json
plan "$H1" saxon-house-ground cfg-BH-ground.json; plan "$H2" saxon-house-first cfg-BH-first.json
plan "$B1" glebe-house-ground cfg-B-ground.json; plan "$B2" glebe-house-first cfg-B-first.json
plan "$B1" tour-glebe-ground cfg-B-ground-mini.json; plan "$B2" tour-glebe-first cfg-B-first-mini.json
