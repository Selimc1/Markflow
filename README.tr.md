<p align="center">
  <img src="docs/logo.png" alt="Markflow logosu" width="128" height="128" />
</p>

<h1 align="center">Markflow</h1>

<p align="center">
  <strong>Windows, macOS ve Linux için hızlı, hafif ve kayıpsız Markdown düzenleyici.</strong><br />
  Markdown yazın, yazarken görüntüsünü görün — Markflow dosyanızı asla yeniden yazmaz.
</p>

<p align="center">
  <a href="https://github.com/Selimc1/Markflow/releases/latest"><img src="https://img.shields.io/github/v/release/Selimc1/Markflow?style=flat-square&color=7c3aed&label=s%C3%BCr%C3%BCm" alt="Son sürüm" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases"><img src="https://img.shields.io/github/downloads/Selimc1/Markflow/total?style=flat-square&color=2563eb&label=indirme" alt="İndirme sayısı" /></a>
  <a href="https://github.com/Selimc1/Markflow/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Selimc1/Markflow/ci.yml?branch=main&style=flat-square&label=derleme" alt="Derleme durumu" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Selimc1/Markflow?style=flat-square&color=16a34a&label=lisans" alt="MIT lisansı" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat-square" alt="Windows, macOS ve Linux" />
</p>

<p align="center">
  <a href="#i̇ndir">İndir</a> ·
  <a href="#özellikler">Özellikler</a> ·
  <a href="#klavye-kısayolları">Kısayollar</a> ·
  <a href="#kaynaktan-derleme">Kaynaktan derleme</a> ·
  <a href="ARCHITECTURE.md">Mimari</a> ·
  <a href="README.md">English</a>
</p>

<p align="center">
  <img src="docs/preview-split.png" alt="Markflow Bölünmüş Ekran: solda ham Markdown, sağda tablo, Mermaid akış şeması ve KaTeX formülleri" width="860" />
</p>

---

## Neden Markflow?

Çoğu Markdown uygulaması ya düz metin gösterir ya da belgenizi sessizce kendi biçimine çevirir.
Markflow ikisini de yapmaz: diskteki `.md` dosyası tek doğru kaynaktır, tüm görünümler onun
üzerine çizilir.

- 🪶 **Küçük ve hızlı.** Chromium paketlemek yerine sistemin WebView'ini kullanır — Windows
  kurulumu yaklaşık **4,5 MB**, boştayken CPU kullanımı sıfıra yakındır.
- 🔒 **Kayıpsız.** Satır sonları (`LF`, `CRLF`, `CR`), UTF-8 BOM, girintiler ve boşluklar olduğu
  gibi korunur. Kayıt önce geçici bir dosyaya yazılır; bir çökme yarım bir belge bırakamaz.
- 🧩 **Gereken yerde zengin.** Tablolar, görev listeleri, görseller, Mermaid diyagramları ve KaTeX
  formülleri yerinde çizilir. Mermaid ve KaTeX yalnızca belge onları kullanıyorsa yüklenir.
- 🛡️ **Gizli.** Hesap yok, telemetri yok, arka planda ağ trafiği yok.

## İndir

<p align="center">
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-windows-x64-setup.exe"><img src="https://img.shields.io/badge/Windows-%C4%B0ndir-0078D4?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiIgZmlsbD0id2hpdGUiPjxyZWN0IHg9IjAiIHk9IjAiIHdpZHRoPSI3LjUiIGhlaWdodD0iNy41Ii8+PHJlY3QgeD0iOC41IiB5PSIwIiB3aWR0aD0iNy41IiBoZWlnaHQ9IjcuNSIvPjxyZWN0IHg9IjAiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48cmVjdCB4PSI4LjUiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48L3N2Zz4=&logoColor=white" alt="Windows için indir" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-arm64.dmg"><img src="https://img.shields.io/badge/macOS-Apple_silicon-000000?style=for-the-badge&logo=apple&logoColor=white" alt="macOS (Apple silicon) için indir" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-x64.dmg"><img src="https://img.shields.io/badge/macOS-Intel-555555?style=for-the-badge&logo=apple&logoColor=white" alt="macOS (Intel) için indir" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.AppImage"><img src="https://img.shields.io/badge/Linux-AppImage-E95420?style=for-the-badge&logo=linux&logoColor=white" alt="Linux (AppImage) için indir" /></a>
</p>

<p align="center">
  Diğer paketler:
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-amd64.deb"><code>.deb</code></a> ·
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.rpm"><code>.rpm</code></a> ·
  Windows <code>.msi</code> ve diğer tüm dosyalar
  <a href="https://github.com/Selimc1/Markflow/releases/latest">sürüm sayfasında</a>
</p>

### İlk açılış

Kurulum dosyaları **henüz kod imzalı değil**, bu yüzden sisteminiz ilk açılışta uyarı verir:

| Sistem | Göreceğiniz uyarı | Yapılacak |
| :--- | :--- | :--- |
| **Windows** | *"Windows bilgisayarınızı korudu"* | **Ek bilgi › Yine de çalıştır**'a tıklayın. |
| **macOS** | *"Markflow açılamıyor"* ya da *"hasar görmüş"* | Markflow'u **Uygulamalar** klasörüne taşıyın, Terminal'de `xattr -cr /Applications/Markflow.app` çalıştırıp yeniden açın. |
| **Linux** | AppImage başlamıyor | `chmod +x Markflow-linux-x86_64.AppImage` |

Sonrasında Markflow kendini güncel tutabilir: **Ayarlar › Güncellemeler › Güncellemeleri Denetle**
yeni sürümü indirir, imzasını doğrular ve kurar.

## Özellikler

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>✍️ Üç görünüm, tek tık</h3>
      <b>Canlı Önizleme</b> yazarken çizer, ham Markdown'ı yalnızca düzenlediğiniz satırda ya da
      blokta gösterir. <b>Bölünmüş Ekran</b> kaynağı ve eşzamanlı önizlemeyi yan yana koyar.
      <b>Kaynak Modu</b> sözdizimi renklendirmeli düz Markdown'dır. <code>Ctrl/Cmd + E</code> ile
      geçiş yapın.
    </td>
    <td width="50%" valign="top">
      <h3>🧮 Diyagramlar ve matematik</h3>
      <code>```mermaid</code> bloklarından <b>Mermaid</b> akış şemaları, sıra diyagramları ve
      daha fazlası. <code>$…$</code>, <code>$$…$$</code>, <code>\(…\)</code> ve
      <code>\[…\]</code> ile <b>KaTeX</b> formülleri — satır içinde, tablolarda ve linklerde.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📝 GitHub Markdown'ın tamamı</h3>
      Hizalamalı tablolar, tıklanabilir görev listeleri, üstü çizili yazı, dipnotlar
      (<code>[^1]</code>), callout'lar (<code>&gt; [!NOTE]</code>, <code>[!TIP]</code>,
      <code>[!WARNING]</code>…), YAML front matter, referans linkler, otomatik linkler ve
      <code>&lt;details&gt;</code>, <code>&lt;kbd&gt;</code> gibi güvenli satır içi HTML.
    </td>
    <td width="50%" valign="top">
      <h3>🖼️ Sorunsuz görseller</h3>
      Göreli yollar, boşluklu ya da Türkçe karakterli klasör ve dosya adları
      (<code>../görseller/fotoğraf%201.png</code>), ağ yolları ve internetteki görseller.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🗂️ Sekmeler ve güvenli düzenleme</h3>
      Birçok dosyayı sekmelerde açın; her birinin kendi geri alma geçmişi ve kaydırma konumu
      vardır. Dosyaları sürükleyip bırakın, Bul ve Değiştir'i kullanın, Otomatik Kaydet'i açın.
      Markflow son açık dosyaları geri getirir, kapatmadan önce kaydetmeyi önerir ve açık bir
      dosyayı başka bir program değiştirince fark eder.
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Rahat kullanım</h3>
      Koyu, Açık ve Sistem temaları, ayarlanabilir yazı boyutu ve satır genişliği, Türkçe ya da
      İngilizce arayüz. Markflow'u Ayarlar'dan varsayılan <code>.md</code> uygulaması yapın.
    </td>
  </tr>
</table>

<details>
  <summary><b>Ekran görüntüsü: Canlı Önizleme</b></summary>
  <br />
  <img src="docs/preview-live.png" alt="Markflow Canlı Önizleme: tablo, Mermaid diyagramı ve KaTeX formülü" />
</details>

## Klavye kısayolları

| İşlem | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Yeni sekme / Dosya aç | `Ctrl + N` / `Ctrl + O` | `Cmd + N` / `Cmd + O` |
| Kaydet / Farklı kaydet | `Ctrl + S` / `Ctrl + Shift + S` | `Cmd + S` / `Cmd + Shift + S` |
| Kapatılan sekmeyi aç / Değiştir / Tam ekran | `Ctrl + Shift + T` / `Ctrl + H` / `F11` | `Cmd + Shift + T` / `Ctrl + H` / `F11` |
| Yazdır veya PDF kaydet | `Ctrl + P` | `Cmd + P` |
| Sekmeyi kapat / Sonraki sekme | `Ctrl + W` / `Ctrl + Tab` | `Cmd + W` / `Cmd + Tab` |
| Görünüm değiştir (Canlı / Bölünmüş / Kaynak) | `Ctrl + E` | `Cmd + E` |
| Bul ve Değiştir | `Ctrl + F` | `Cmd + F` |
| Kalın / İtalik / Kod / Üstü çizili / Link | `Ctrl + B` / `I` / `` ` `` / `Shift + X` / `K` | `Cmd + B` / `I` / `` ` `` / `Shift + X` / `K` |
| Canlı Önizleme'de linki aç | `Ctrl + Tık` | `Cmd + Tık` |
| Yakınlaştır / Uzaklaştır / Sıfırla | `Ctrl + +` / `-` / `0` | `Cmd + +` / `-` / `0` |
| Ayarlar | `Ctrl + ,` | `Cmd + ,` |

## Gizlilik

Markflow tamamen bilgisayarınızda çalışır. Ayarlar, sisteminizin standart uygulama yapılandırma
klasöründe (`settings.json`) saklanır. Tek ağ trafiği şunlardır:

- **Sizin başlattığınız güncelleme denetimleri** (Ayarlar › Güncellemeler) ve varsayılan olarak
  kapalı olan *Açılışta Denetle* seçeneği. Güncellemeler kurulmadan önce imzaları doğrulanır.
- Açtığınız belgenin bağlantı verdiği **internetteki görseller** (`https://…`).

## Kaynaktan derleme

[Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (stable) ve sisteminiz için
[Tauri v2 gereksinimleri](https://v2.tauri.app/start/prerequisites/) gerekir.

```bash
git clone https://github.com/Selimc1/Markflow.git
cd Markflow
npm install
npm run tauri dev      # anında yenilemeyle çalıştır
npm run tauri build    # platformunuz için kurulum paketlerini üret
```

[Tauri v2](https://v2.tauri.app) ve [Rust](https://www.rust-lang.org) ·
[Svelte 5](https://svelte.dev) · [CodeMirror 6](https://codemirror.net) ·
[Marked](https://marked.js.org) · [DOMPurify](https://github.com/cure53/DOMPurify) ·
[Mermaid](https://mermaid.js.org) · [KaTeX](https://katex.org) ile geliştirildi.
Parçaların nasıl birleştiği için [ARCHITECTURE.md](ARCHITECTURE.md) dosyasına bakın.

## Yol haritası

- [x] Canlı Önizleme, Bölünmüş Ekran ve Kaynak Modu
- [x] Mermaid, KaTeX, callout'lar, dipnotlar ve front matter
- [x] Sekmeler, sürükle-bırak, Otomatik Kaydet, uygulama içi güncelleme
- [ ] Belge ana hattı (içindekiler) kenar çubuğu
- [x] Dosya Markflow dışında değişince yeniden yükleme
- [x] Yazdırma, PDF ve HTML dışa aktarma
- [ ] Kod imzalı kurulum dosyaları

## Katkıda bulunma

Hata bildirimleri ve öneriler [Issues](https://github.com/Selimc1/Markflow/issues) sayfasında, pull
request'ler de memnuniyetle karşılanır — önce [CONTRIBUTING.md](CONTRIBUTING.md) dosyasını okuyun.
`test/markflow-test.md`, tüm çizim özelliklerini deneyen bir kontrol belgesidir.

## Lisans

[MIT](LICENSE) © [Selimc1](https://github.com/Selimc1)
