#!/bin/sh
# F — static parked airliners: FlightGear AI models (fgdata AI/Aircraft, GPL-2.0) -> models/airport/ac/<id>/model.glb
# via agent M's converter (tools/M/convert.py). Usage: sh tools/F/convert_aircraft.sh
AI=/home/user/fg/fgdata/AI/Aircraft
cd "$(dirname "$0")/../.."
for spec in b738-ua:738/738-UnitedAirlines b738-as:738/738-AlaskaAirlines b738-aa:738/738-AmericanAirlines b738-dl:738/738-Delta \
            a320-b6:A320/A320-JetBlue a321-aa:A321/A321-American a320-ua:A320/A320-UnitedAirlines a321-dl:A321/A321-Delta \
            b77w-ua:777/77W-UnitedAirlines b789-ua:787/789-UnitedAirlines b77w-ek:777/77W-Emirates b77w-cx:777/77W-CathayPacific \
            b789-ba:787/789-BritishAirways b788-nh:787/788-ANA b77w-kl:777/77W-Korean; do
  id=${spec%%:*}; src=${spec#*:}
  python3 tools/M/convert.py --model "$AI/$src.xml" --out "models/airport/ac/$id" --fg-root /home/user/fg/fgdata --texture-max 1024 > "/home/user/work/F/conv/$id.log" 2>&1 || echo "FAIL $id"
  rm -f "models/airport/ac/$id/anim.json"
done
du -sh models/airport/ac; for d in models/airport/ac/*; do printf "%s %s\n" "$(basename $d)" "$(stat -c %s $d/model.glb 2>/dev/null)"; done | tr '\n' ' '
