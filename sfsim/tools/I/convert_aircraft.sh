#!/bin/sh
# I — extra AI airliner liveries (FlightGear fgdata AI/Aircraft, GPL-2.0) -> models/traffic/ac/<id>/model.glb
# via agent M's converter (tools/M/convert.py). F's 15 liveries in models/airport/ac/ are reused as-is.
# Usage: sh tools/I/convert_aircraft.sh
AI=/home/user/fg/fgdata/AI/Aircraft
cd "$(dirname "$0")/../.."
mkdir -p /home/user/work/I/conv
for spec in b733-wn:733/733-SouthWestAirlines e175-ua:E70/ERJ175-United e175-as:E70/ERJ175-AlaskaAirlines \
            a359-sq:A350/359-Singapore b744-lh:747/744-Lufthansa; do
  id=${spec%%:*}; src=${spec#*:}
  nice -n 10 python3 tools/M/convert.py --model "$AI/$src.xml" --out "models/traffic/ac/$id" --fg-root /home/user/fg/fgdata --texture-max 1024 > "/home/user/work/I/conv/$id.log" 2>&1 || echo "FAIL $id"
  rm -f "models/traffic/ac/$id/anim.json"
done
du -sh models/traffic/ac; for d in models/traffic/ac/*; do printf "%s %s\n" "$(basename $d)" "$(stat -c %s $d/model.glb 2>/dev/null)"; done | tr '\n' ' '
