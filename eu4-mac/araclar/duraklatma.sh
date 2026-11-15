#!/bin/bash
# duraklatma.sh — maçta duraklatma haklarının bekçisi (bash 3.2 uyumlu, macOS + Linux)
#
# Kurallar (DURUM.md'deki varsayım): kısa hak 2 dk'da bir en fazla 15 sn,
# uzun hak 5 dk'da bir en fazla 60 sn; süreler aynı türdeki bir önceki
# duraklatmanın BİTİŞİNDEN sayılır. KATI=1 verilirse muhafazakâr yorum:
# herhangi bir duraklatmanın bitişi iki sayacı da yeniden başlatır.
#
# Kullanım:
#   duraklatma.sh durum              haklar şu an kullanılabilir mi, açık duraklatma var mı
#   duraklatma.sh basla kisa|uzun    Space'e basmadan HEMEN ÖNCE çağır (hak yoksa çıkış kodu 1)
#   duraklatma.sh bitir              Space ile devam ettirdikten HEMEN SONRA çağır
#   duraklatma.sh rakip              rakibin duraklatmasını gördüğünde kaydet (bilgi amaçlı)
#   duraklatma.sh gecmis [n]         son n kayıt
#
# Ölçülen aralık [basla çağrısı, bitir çağrısı] gerçek duraklatmayı kapsar,
# yani ölçüm her zaman güvenli tarafta kalır.

KISA_SURE=15; KISA_ARALIK=120
UZUN_SURE=60; UZUN_ARALIK=300
# Pay: kısa hakta en fazla 11 sn, uzun hakta en fazla 50 sn kullan; aralıklara +5 sn ekle.
KISA_BUTCE=11; UZUN_BUTCE=50; ARALIK_PAYI=5

DIZIN="$(cd "$(dirname "$0")" && pwd)"
LOG="${DURAKLATMA_LOG:-$DIZIN/../mac/duraklatma.log}"
ACIK="${LOG}.acik"
mkdir -p "$(dirname "$LOG")"; touch "$LOG"

simdi() { date +%s; }

# Bir türün son bitiş zamanı (KATI=1 ise herhangi bir türün)
son_bitis() {
  local tur="$1"
  if [ "${KATI:-0}" = "1" ]; then
    awk '$1=="kisa"||$1=="uzun"{t=$3} END{print (t==""?0:t)}' "$LOG"
  else
    awk -v t="$tur" '$1==t{b=$3} END{print (b==""?0:b)}' "$LOG"
  fi
}

hak_durumu() {  # $1=tur -> "HAZIR" ya da kalan saniye
  local tur="$1" aralik son gecen
  if [ "$tur" = "kisa" ]; then aralik=$KISA_ARALIK; else aralik=$UZUN_ARALIK; fi
  son=$(son_bitis "$tur"); gecen=$(( $(simdi) - son ))
  local gerek=$(( aralik + ARALIK_PAYI ))
  if [ "$son" = "0" ] || [ "$gecen" -ge "$gerek" ]; then echo "HAZIR"; else echo $(( gerek - gecen )); fi
}

case "$1" in
  durum)
    if [ -s "$ACIK" ]; then
      read tur bas < "$ACIK"; gecen=$(( $(simdi) - bas ))
      if [ "$tur" = "kisa" ]; then butce=$KISA_BUTCE; sinir=$KISA_SURE; else butce=$UZUN_BUTCE; sinir=$UZUN_SURE; fi
      echo "ACIK DURAKLATMA: $tur, ${gecen} sn geçti, bütçeye kalan $(( butce - gecen )) sn (kural sınırı $sinir sn)"
    else
      echo "açık duraklatma yok"
    fi
    k=$(hak_durumu kisa); u=$(hak_durumu uzun)
    if [ "$k" = "HAZIR" ]; then echo "kisa: HAZIR (bütçe ${KISA_BUTCE} sn)"; else echo "kisa: ${k} sn sonra"; fi
    if [ "$u" = "HAZIR" ]; then echo "uzun: HAZIR (bütçe ${UZUN_BUTCE} sn)"; else echo "uzun: ${u} sn sonra"; fi
    ;;
  basla)
    tur="$2"
    if [ "$tur" != "kisa" ] && [ "$tur" != "uzun" ]; then echo "kullanım: basla kisa|uzun" >&2; exit 2; fi
    if [ -s "$ACIK" ]; then echo "HATA: zaten açık bir duraklatma var: $(cat "$ACIK")" >&2; exit 1; fi
    d=$(hak_durumu "$tur")
    if [ "$d" != "HAZIR" ]; then echo "YASAK: $tur hak ${d} sn sonra açılıyor. DURAKLATMA." >&2; exit 1; fi
    echo "$tur $(simdi)" > "$ACIK"
    if [ "$tur" = "kisa" ]; then echo "BASLADI kisa — bütçe ${KISA_BUTCE} sn"; else echo "BASLADI uzun — bütçe ${UZUN_BUTCE} sn"; fi
    ;;
  bitir)
    if [ ! -s "$ACIK" ]; then echo "HATA: açık duraklatma yok" >&2; exit 1; fi
    read tur bas < "$ACIK"; bit=$(simdi); sure=$(( bit - bas ))
    echo "$tur $bas $bit $sure" >> "$LOG"; : > "$ACIK"
    if [ "$tur" = "kisa" ]; then sinir=$KISA_SURE; else sinir=$UZUN_SURE; fi
    if [ "$sure" -gt "$sinir" ]; then echo "IHLAL: $tur duraklatma ${sure} sn sürdü (sınır $sinir). Kullanıcıya bildir." >&2; exit 3; fi
    echo "BITTI $tur ${sure} sn (sınır $sinir)"
    ;;
  rakip)
    t=$(simdi); echo "rakip $t $t 0" >> "$LOG"; echo "rakip duraklatması kaydedildi"
    ;;
  gecmis)
    tail -n "${2:-10}" "$LOG"
    ;;
  *)
    sed -n '2,20p' "$0"; exit 2
    ;;
esac
