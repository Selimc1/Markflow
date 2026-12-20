---
title: Markflow Test Suite
author: Selim
tags: [markdown, katex, mermaid, callouts]
---

# Markflow test dosyası

Her testin bir kodu var (T00, T01, T02…). Hata görürsen kodu ve ne gördüğünü yaz. Her testi üç modda kontrol et: **Live**, **Split**, **Source**. Live'da önce imleç başka yerdeyken, sonra imleci satıra getirince bak.

T00 YAML Frontmatter (en üstteki `---` bloğu): Live ve Split'te daraltılabilir **Properties** kartı olarak görünmeli; tıklayınca ham YAML açılmalı.

---

## 1. Başlıklar

# T01 H1 başlık
## T02 H2 başlık
### T03 H3 başlık
#### T04 H4 başlık
##### T05 H5 başlık
###### T06 H6 başlık
   ## T07 Üç boşluk girintili başlık (Live'da `##` gizlenmeli)
####### T08 Yedi diyez: başlık DEĞİL, düz metin kalmalı
#T09 Boşluksuz diyez: başlık DEĞİL

## T10 Aynı isim
## T10 Aynı isim
## T10 Aynı isim 1
## T11 A & B "tırnak" 'tek' <etiket>
## T12 Türkçe: Çağrı Şükrü İğne Öğün Ümit

T13 Anchor linkleri (Split'te tıkla, ilgili başlığa kaymalı):
[T10'a git](#t10-aynı-isim) · [ikinci T10](#t10-aynı-isim-1) · [üçüncü T10](#t10-aynı-isim-2) · [T11'e git](#t11-a-b-tırnak-tek-etiket) · [T12'ye git](#t12-türkçe-çağrı-şükrü-iğne-öğün-ümit)

---

## 2. Yazı biçimleri

T14 **kalın** ve __alt çizgili kalın__
T15 *italik* ve _alt çizgili italik_
T16 ***kalın italik*** ve **kalın içinde *italik* var**
T17 ~~üstü çizili~~ ve ~tek tilde~
T18 `satır içi kod` ve ``çift `ters tırnak` içeren kod``
T19 Kaçışlı karakterler: \*yıldız değil\* \_alt çizgi değil\_ \`kod değil\`
T20 Satır sonunda iki boşluk ile satır kırma:  
bu satır bir öncekinin devamı ama alt satırda görünmeli
T21 Emoji ve semboller: 🚀 ✅ ⚠️ € ₺ © ™ → ≤ ≥
T22 Çok uzun satır: Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit sonuna kadar kaydırma çubuğu çıkmadan sarılmalı.

---

## 3. Linkler

T23 Normal link: [Markflow GitHub](https://github.com/Selimc1/Markflow)
T24 Başlıklı link: [başlıklı](https://example.com "Bu bir başlık")
T25 Büyük harfli şema: [büyük harf](HTTPS://example.com) (Ctrl/Cmd+Click ile açılmalı)
T26 Mail: [mail at](mailto:test@example.com)
T27 Çıplak URL: https://example.com/otomatik-link
T28 Köşeli otomatik link: <https://example.com/kose>
T29 Göreli .md (boşluklu klasör ve dosya): [link hedefi](alt%20klasör/link%20hedefi.md)
T30 Göreli .md (boşluk kodlanmamış, açı parantezli): [link hedefi 2](<alt klasör/link hedefi.md>)
T31 Olmayan dosya: [yok](olmayan-dosya.md) (hiçbir şey olmamalı, uygulama başka sayfaya gitmemeli)
T32 URL içinde dolar: [dolar link](https://example.com/?a=$1&b=$2) (link bozulmamalı, `$1` formüle dönmemeli)
T33 Referans link: [referans][ref1]
T34 İki satıra bölünmüş link (Live'da çökmemeli, kaynak metin kalabilir): [birinci
ikinci satır](https://example.com)
T35 Başlığı alt satırda link: [metin](https://example.com
"alt satırda başlık")

[ref1]: https://example.com/referans

---

## 4. Görseller

T36 Göreli görsel (boşluklu dosya adı, %20):
![boşluklu görsel](g%C3%B6rsel%20bo%C5%9Fluklu.png)

T37 Göreli görsel (açı parantezli, boşluk kodlanmamış):
![boşluklu görsel 2](<görsel boşluklu.png>)

T38 Alt klasördeki görsel:
![küçük](alt%20klasör/küçük.png)

T39 `..` ile yukarı çıkıp geri inen yol:
![küçük 2](alt%20klasör/../alt%20klasör/küçük.png)

T40 Repo kökündeki logo (`../docs/logo.png`):
![logo](../docs/logo.png "başlıklı görsel")

T40b Sonunda `?v=2` ve `#koyu` olan görsel (yine görünmeli):
![logo sorgulu](../docs/logo.png?v=2) ![logo hashli](../docs/logo.png#koyu)

T41 Olmayan görsel (kırık ikon görünmeli, çökme olmamalı):
![yok](olmayan.png)

T42 İnternetten görsel:
![uzak](https://raw.githubusercontent.com/Selimc1/Markflow/main/docs/logo.png)

T43 Alt metni iki satıra bölünmüş görsel (Live'da çökmemeli): ![alt
ikinci satır](alt%20klasör/küçük.png)

T44 Linkli görsel: [![küçük linkli](alt%20klasör/küçük.png)](https://example.com)

---

## 5. Listeler

- T45 Madde 1
- T46 Madde 2
  - T47 İç madde
    - T48 İç içe madde
* T49 Yıldızlı madde
+ T50 Artılı madde

1. T51 Numaralı 1
2. T52 Numaralı 2
   1. T53 İç numaralı
10. T54 İki basamaklı numara

- [ ] T55 Yapılmamış görev (Live'da tıklayınca `[x]` olmalı)
- [x] T56 Yapılmış görev (üstü çizili görünmeli)
- [X] T57 Büyük X ile yapılmış görev
  - [ ] T58 İç görev

- T59 Liste içinde `kod`, **kalın** ve $a+b$ formül

---

## 6. Alıntılar

> T60 Tek satırlık alıntı

> T61 Çok satırlı alıntı birinci satır
> ikinci satır **kalın** ile
>
> boş satırdan sonraki paragraf

> T62 Dış alıntı
> > T63 İç alıntı (Live'da `> >` ikisi de gizlenmeli)
> > > T64 Üçüncü seviye

> T65 Alıntı içinde tablo (Live'da üstte yetim `>` kalmadan tablo olarak çizilmeli)
>
> | a | b |
> |---|---|
> | 1 | 2 |

> [!NOTE]
> T65b GitHub/Obsidian **Note** callout kutusu (mavi sol çizgi ve rozet).

> [!TIP]
> T65c **Tip** callout kutusu (yeşil).

> [!IMPORTANT]
> T65d **Important** callout kutusu (mor).

> [!WARNING]
> T65e **Warning** callout kutusu (kehribar).

> [!CAUTION]
> T65f **Caution** callout kutusu (kırmızı).

---

## 7. Kod blokları

T66 Normal kod bloğu, içindeki dolarlar formüle DÖNMEMELİ:

```bash
echo $HOME:$PATH
price=$100 and $200
```

T67 Tilde ile kod bloğu, `$b$` formüle DÖNMEMELİ:

~~~python
a = "$b$"
print("$$ formül değil $$")
~~~

T68 Kod bloğu içinde tek başına `$$` satırı (sonraki gerçek formülleri bozmamalı):

```
$$
bu kod, formül değil
```

T69 Dört boşluk girintili kod (`$x$` formüle DÖNMEMELİ):

    girintili kod $x$ satırı
    ikinci satır

T70 Dili belirtilmemiş blok:

```
düz metin
```

T71 Dört ters tırnaklı blok, içinde üç ters tırnak:

````markdown
```js
console.log("iç içe");
```
````

T71b Kod bloğu sözdizimi renklendirme ve kopyalama (Live'da ```` ```python ```` gizlenip üstte dil etiketi görünmeli; Split'te renkli kod + sağ üstte **Copy** düğmesi çalışmalı):

```python
def reflection(zl, z0=50):
    return (zl - z0) / (zl + z0)
```

---

## 8. Matematik (KaTeX)

T72 Satır içi formül: $x^2 + y^2 = z^2$ cümle devam ediyor.
T73 Bir satırda iki formül: $a$ ve $b$ ayrı ayrı.
T74 Kaçışlı dolar formül DEĞİL: Fiyat \$5 ve \$10.
T74b Kaçışlı dolar formül içinde: $\$5 + \$10$ tek formül olmalı
T74c Karışık: Costs $5 or \$10 düz metin kalmalı
T75 Dolar arasında boşluk varsa formül DEĞİL: $ 5 ve 10 $
T76 Satır içi kod içinde dolar formül DEĞİL: `$x$`
T77 Paragraf içinde display math: önce $$\sum_{i=1}^{n} i$$ sonra metin
T78 Tek satırlık display math:

$$E = mc^2$$

T79 Çok satırlı display math:

$$
\int_0^\infty e^{-x}\,dx = 1
$$

T80 Display math'ten sonra **kalın** yazı düzgün görünmeli (hemen alt satırda):
$$
a+b=c
$$
**T80 bu satır kalın görünmeli**


T81 Üstteki iki boş satır korunmalı (formül alttaki boş satırları yutmamalı).

T82 Hatalı LaTeX (çökmemeli, kırmızı/ham gösterim yeterli): $\frac{1}{$

T83 Matris:

$$
\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}
$$

T84 Türkçe metin içinde formül: Çemberin alanı $\pi r^2$ olur.

T84b Satır içi LaTeX `\(...\)` ve paragraf içi `\[...\]`: enerji \(E = mc^2\) ve Pisagor \[a^2 + b^2 = c^2\] sonucu.

T84c Çok satırlı `\[ ... \]` display LaTeX bloğu:

\[
Z_{ij} = \left.\frac{V_i}{I_j}\right|_{I_k = 0,\; k \neq j}
\]

T84d Çitli `latex` kod bloğu (hem Live hem Split'te KaTeX formülü olarak çizilmeli):

```latex
[V] = [Z][I], \qquad [I] = [Y][V], \qquad [Y] = [Z]^{-1}
```

T84e Çitli `math` kod bloğu:

```math
Y_{11} = \frac{Z_{22}}{\Delta Z}, \quad Y_{12} = \frac{-Z_{12}}{\Delta Z}
```

---

## 9. Tablolar

T85 Basit tablo:

| Sütun A | Sütun B | Sütun C |
|---------|---------|---------|
| 1       | 2       | 3       |
| dört    | beş     | altı    |

T86 Hizalamalı tablo (sol / orta / sağ):

| Sol | Orta | Sağ |
|:----|:----:|----:|
| a   |  b   |   c |
| uzun metin | orta | 123,45 |

T87 Tablo içinde biçimler, kod, link, formül ve görsel:

| Tür | Örnek |
|-----|-------|
| Kalın | **kalın** |
| Kod | `kod $x$` |
| Link | [link](https://example.com) |
| Formül | $\alpha + \beta$ |
| Görsel | ![küçük](alt%20klasör/küçük.png) |
| Kaçışlı boru | a \| b |

T88 Tablonun altındaki satırlara tıkla: imleç doğru satıra gitmeli (görsel yüklenince kayma olmamalı).

---

## 10. Mermaid diyagramları

T89 Akış şeması:

```mermaid
flowchart LR
  A[Başla] --> B{Karar?}
  B -->|Evet| C[Devam]
  B -->|Hayır| D[Dur]
```

T90 Sıra diyagramı:

```mermaid
sequenceDiagram
  Kullanıcı->>Markflow: Dosya aç
  Markflow-->>Kullanıcı: İçerik
```

T91 Hatalı Mermaid (çökmemeli, hata mesajı göstermeli):

```mermaid
flowchart LR
  A --> 
  bu geçersiz
```

T92 Tema değiştir (koyu ↔ açık hızlıca birkaç kez): diyagramlar son temada kalmalı.

---

## 11. Yatay çizgiler

T93 Üç tire:

---

T94 Üç yıldız:

***

T95 Üç alt çizgi:

___

T96 Çizginin altındaki satıra tıkla: imleç bu satıra gelmeli.

---

## 12. HTML ve güvenlik

T97 Satır içi HTML: <kbd>Ctrl</kbd> + <kbd>S</kbd> ve <mark>işaretli</mark>
T98 Script çalışmamalı (uyarı penceresi ÇIKMAMALI): <script>alert("XSS")</script>
T99 onerror çalışmamalı: <img src="x" onerror="alert('XSS')">
T100 javascript: linki çalışmamalı: [tıkla](javascript:alert('XSS'))
T101 Bozuk matematik özniteliği çökertmemeli: <span data-mf-math="50%">yüzde</span> sonra $y$ formülü yine çizilmeli
T102 HTML blok:

<details>
<summary>T102 Aç/kapa</summary>

İçerik **kalın** ile.

</details>

---

## 13. Karışık / kenar durumları

T103 Satır başında boşluklu dolar: $x$ başta formül
T104 Bitişik formüller: $a$$b$
T105 Kalın içinde formül: **kalın $k$ formül**
T106 Link içinde formül: [formül $f$ link](https://example.com)
T107 Kod içinde kalın işareti: `**kalın değil**`
T108 Üst üste iki boş satır ve sonra metin:


T108 bu satır iki boş satırdan sonra

T109 Dipnot (footnote) testleri: İlk referans[^1], tek kelimelik tanım referansı[^2] ve kod içindeki `[^kod]` dipnota DÖNMEMELİ.

[^1]: Birinci dipnot açıklaması — Live'da `[1]` etiketi ve sol çizgi ile, Split'te tıklanabilir liste olarak görünmeli.
[^2]: TekKelime

T109b Dosyanın son satırı, altında boş satır yok. Kaydedip tekrar açınca satır sonları ve BOM korunmalı.

---

## 14. Davranış testleri (yazmak yerine yap)

- T110 Ctrl+B iki kez: kalın yapıp geri almalı. Ctrl+I iki kez: italik yapıp geri almalı.
- T111 Kalın bir kelimeyi seç (yıldızlar hariç) → Ctrl+I: `***kelime***` olmalı, kalınlık bozulmamalı.
- T112 T23 linkine Ctrl/Cmd+Click: tarayıcıda açılmalı. Normal tık: sadece imleç gelmeli.
- T113 T29 linkine Split'te tıkla: `link hedefi.md` yeni sekmede açılmalı.
- T114 Bir şey yaz, kaydetmeden Ctrl+W'ye hızlıca iki kez bas: tek onay penceresi çıkmalı, başka sekme silinmemeli.
- T115 Ayarlardan otomatik kaydı aç, bir şey yaz, 1 saniye içinde Ctrl+Shift+S: pencere açıkken orijinal dosya değişmemeli.
- T116 Kaydetmeden pencereyi kapat (Alt+F4'e üst üste bas): tek onay penceresi çıkmalı.
- T117 Bu dosyayı "Farklı Kaydet" ile açık olan başka bir dosyanın üzerine kaydet: o sekme kapanmalı (kaydedilmemişse kayıt reddedilmeli).
- T118 Sekmenin × düğmesine Tab ile gelip Enter: sekme kapanmalı.
- T119 Ctrl+, iki kez: ayarlar açılıp kapanmalı.
- T120 Metin seç: seçim rengi tek kat olmalı (üst üste iki renk yok).
- T121 Dosyayı Gezgin'den sürükleyip bırak: yeni sekmede açılmalı.
- T122 Aynı dosyayı tekrar aç: ikinci sekme açılmamalı, mevcut sekmeye geçmeli.
- T123 Komut satırından göreli yolla aç (`Markflow.exe test\markflow-test.md`): görseller görünmeli.
- T124 Sekmeler arası hızlı geçiş (Ctrl+Tab): her sekme kendi kaydırma konumunda kalmalı.
- T125 Yazı boyutu: Ctrl+= / Ctrl+- / Ctrl+0.
