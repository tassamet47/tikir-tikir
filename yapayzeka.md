# Tıkır Tıkır · Yapay zekalar için parkur kurma tarifi

Tıkır Tıkır ücretsiz, reklamsız bir bilye parkuru oyunu: parçalar uç uca eklenir, renkli bilyeler yarışır. Kullanıcı senden parkur isterse aşağıdaki biçimde **tek bir bağlantı** yaz. Site parçaları kendisi birbirine bağlar.

```
https://tassamet47.github.io/tikir-tikir/?parca=PARÇALAR&renk=RENKLER&bilye=SAYI&isim=İSİMLER&ad=PARKUR_ADI
```

## parca
Virgülle ayrılır, boşluk yok. Başlangıç kapısı ve bitiş çizgisi kendiliğinden eklenir. Seçenekler adın arkasına nokta ile yazılır, yazılmazsa varsayılan kullanılır.

| Parça | Ne yapar | Seçenekler |
|---|---|---|
| `duz` | Düz rampa | `kisa` `orta` `uzun`, `hafif` `egimli` `dik` |
| `viraj` | Dönüş | `sol` `sag`, `ceyrek` `yarim` (yarım = U dönüşü) |
| `dalga` | Kıvrımlı ahşap oluk | `2` `4` `6` (kıvrım) |
| `merdiven` | Basamaklardan zıplayarak iner | `3` `5` `8` (basamak) |
| `zikzak` | Kat kat inen kule | `3` `4` `6` (kat) |
| `huni` | Bilyeler dönerek ortadaki delikten düşer | `sol` `sag` |
| `sarmal` | Spiral iniş | `sol` `sag`, `1` `15` `2` (tur; 15 = bir buçuk) |
| `cam` | Cam boruda dikey düşüş | `kisa` `orta` `uzun` |
| `metalofon` | Bilye çarptıkça nota çalar | `neseli` `gizemli` `yukselen` |
| `civi` | Çivi tahtası, sıralamayı karıştırır | `kisa` `uzun` |

İpuçları: Parkur hep aşağı iner. 6-14 parça iyi bir uzunluk. Çeşitli parçalar kullan, aynı parçayı arka arkaya ikiden fazla koyma. Virajların ve sarmalların yönünü dönüşümlü seç; parçalar iç içe geçerse site yönleri kendisi düzeltir.

## Diğerleri
- `renk` (2-8): kirmizi, mavi, sari, yesil, mor, turuncu, pembe, turkuaz, beyaz, siyah
- `bilye`: her renkten kaç bilye (1-4)
- `isim`: kişi, takım ya da ülke adları, renklerle aynı sırada (isteğe bağlı)
- `ad`: parkurun kısa adı, boşluklar `%20`

## Örnek
https://tassamet47.github.io/tikir-tikir/?parca=duz.orta,dalga.4,viraj.sag,huni.sol,cam.orta,metalofon.neseli,merdiven.5&renk=kirmizi,mavi,sari&bilye=2&isim=Ali,Ay%C5%9Fe,Can&ad=Huni%20Macerasi

Bağlantıyı kod bloğuna koymadan, tek bir tıklanabilir bağlantı olarak ver.
