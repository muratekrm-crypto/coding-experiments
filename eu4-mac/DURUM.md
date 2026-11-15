# DURUM — EU4 maç hazırlığı

Son güncelleme: 2026-11-15, oturum 1 (bulut konteyneri, Mac'e erişim YOK)

## Neredeyim
- **Aşama 0 (fizibilite): ENGELLİ.** Bu oturum bulutta çalışıyor; computer use araçları yok,
  Mac'teki EU4 dosyalarına erişim yok, ağ politikası EU4 wiki'sini/forumu/Reddit'i engelliyor
  (yalnızca GitHub ve paket kayıtları açık). Ortam oluşturma isteği servis tarafından reddedildi.
- Çözüm (kullanıcıdan istendi): çalışmayı Mac'te yerel bir Claude Code oturumunda sürdürmek,
  Claude masaüstü uygulamasında Computer use'u açmak. Ayrıntı: `00-fizibilite.md`.

## Bitenler
- Dizin yapısı: `araclar/` (betikler), `arsiv/` (bilgi bankası), `eslesme/` (eşleşme kitabı),
  `prova/` (prova kayıtları), `mac/` (maç sırasında yazılan kayıtlar).
- `araclar/duraklatma.sh`: duraklatma hakkı bekçisi. Linux'ta test edildi; Mac'te bir kez daha
  test edilecek. Kısa hak bütçesi 11 sn, uzun hak bütçesi 50 sn, aralıklara +5 sn pay.
  `KATI=1` ile muhafazakâr yorum (her duraklatma iki sayacı da sıfırlar).
- `00-fizibilite.md`: araç durumu, kullanıcıdan istenenler, Mac'te uygulanacak ölçüm protokolü.

## Sırada (öncelik sırasıyla)
1. Mac'te yerel oturum açılınca: bu dalı çek (`claude/cool-davinci-q9fzwl`), DURUM.md'yi oku.
2. Computer use erişimi iste: EU4, onu başlatan uygulama (Steam ve/veya Paradox Launcher).
3. Aşama 0 ölçümleri (`00-fizibilite.md` → "Ölçüm protokolü"); sonuçları buraya yaz.
4. Oyun sürümünü kurulum dosyalarından ve ana menüden oku.
5. Oyun dosyalarından ülke tablosu, eşleşme matrisi (araclar/ altındaki ayrıştırıcı).
6. Bilgi bankası (Aşama 1): wiki + oyun dosyaları; her başlığın sonunda "maçta neyi değiştirir".
7. Ülke seçimi, eşleşme kitabı, prova, maç kitabı.

## Kararlar ve varsayımlar
- Maç kuralları: kullanıcının ana talimatındaki köşeli parantezli varsayımlar geçerli.
- Duraklatma: iki hak ayrı ayrı sayılır (varsayım). Bekçi betik bunu uygular.
- Depo özel (private); plan dosyaları rakipten gizli kalmalı. Depoyu herkese açık yapma.

## Açık sorular (arkadaşla netleştirilecek; tam liste araştırmadan sonra)
- Rakip duraklattığında oyunu ben devam ettirebilir miyim, yoksa yalnızca duraklatan mı?
- Vasal / junior partner / personal union yapılmak maçı bitirir mi? (Kendim için yenilgi sayıyorum.)
- Kural dışı sayılabilecek taktikler listesi → araştırma sonrası.

## Ölçümler
(henüz yok — Mac erişimi bekleniyor)
