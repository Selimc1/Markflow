# Markflow

**Ultra hafif, %100 kayıpsız Markdown düzenleyici.** **Windows**, **macOS** ve **Linux** üzerinde
en düşük RAM ve sıfıra yakın boşta CPU tüketimiyle `.md` dosyalarını açın, okuyun ve düzenleyin —
tabloları, diyagramları, matematik formüllerini ve görselleri ham Markdown yapısını bozmadan
görüntüleyin.

[İndir](#i̇ndir) · [Neler yapar?](#neler-yapar) · [Klavye kısayolları](#klavye-kısayolları) ·
[Mimari](ARCHITECTURE.md) · [Katkıda bulunma](CONTRIBUTING.md) · [English](README.md)

![Bölünmüş Ekranda Markflow: solda ham Markdown, sağda tablo, Mermaid akış şeması ve KaTeX formülleri](docs/preview-split.png)

## İndir

<p align="center">
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-windows-x64-setup.exe"><img src="https://img.shields.io/badge/Windows-%C4%B0ndir-0078D4?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiIgZmlsbD0id2hpdGUiPjxyZWN0IHg9IjAiIHk9IjAiIHdpZHRoPSI3LjUiIGhlaWdodD0iNy41Ii8+PHJlY3QgeD0iOC41IiB5PSIwIiB3aWR0aD0iNy41IiBoZWlnaHQ9IjcuNSIvPjxyZWN0IHg9IjAiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48cmVjdCB4PSI4LjUiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48L3N2Zz4=&logoColor=white" alt="İndir: Windows"></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-arm64.dmg"><img src="https://img.shields.io/badge/macOS-Apple_silicon-000000?style=for-the-badge&logo=apple&logoColor=white" alt="İndir: macOS (Apple silicon)"></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-x64.dmg"><img src="https://img.shields.io/badge/macOS-Intel-555555?style=for-the-badge&logo=apple&logoColor=white" alt="İndir: macOS (Intel)"></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.AppImage"><img src="https://img.shields.io/badge/Linux-AppImage-E95420?style=for-the-badge&logo=linux&logoColor=white" alt="İndir: Linux (AppImage)"></a>
</p>

<p align="center">
  Diğer paketler: <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-amd64.deb"><code>.deb</code></a> ·
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.rpm"><code>.rpm</code></a> ·
  <a href="https://github.com/Selimc1/Markflow/releases/latest">tüm dosyalar</a>
</p>

Markflow, **Windows** (`.exe` / `.msi`), **macOS** (Apple silicon ve Intel `.dmg`) ve **Linux**
(`.AppImage` / `.deb` / `.rpm`) için ücretsiz ve açık kaynaklıdır. Hazır kurulum paketleri
[GitHub Releases](https://github.com/Selimc1/Markflow/releases) sayfasında yayınlanır. Chromium
paketlemek yerine işletim sisteminin yerleşik WebView bileşenini kullandığı için Windows kurulum
dosyası yalnızca **~4.4 MB** (NSIS) / **~5.1 MB** (MSI) boyutundadır.

Kurulum paketleri şu an kod imzalı değildir. Windows'ta SmartScreen *"Windows kişisel bilgisayarınızı
korudu"* uyarısı gösterirse **Ek bilgi › Yine de çalıştır** seçeneğini kullanabilirsiniz. macOS'ta
ilk açılışta uygulamaya sağ tıklayıp **Aç** demeniz yeterlidir. Ayrıntılar için:
[Code signing policy](CODE_SIGNING_POLICY.md).

**Kod imzalama:** Windows kurulum paketleri [SignPath Foundation](https://signpath.org) açık kaynak
programı üzerinden imzalanacak (başvuru sürüyor). Free code signing provided by
[SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## Neler yapar?

- **Tek tıkla üç hibrit görünüm.** Üst çubuktan veya `Ctrl/Cmd + E` ile **Canlı Önizleme** (satır
  içi biçimlendirilmiş görünüm; imleç geldiğinde ham Markdown açılır), **Bölünmüş Ekran** (solda
  ham editör, sağda senkronize önizleme) ve **Kaynak Modu** (sözdizimi renklendirmeli saf metin)
  arasında anında geçiş yapın.
- **%100 kayıpsız dosya motoru.** Ham `.md` dosyası her zaman tek doğruluk kaynağıdır — Markflow
  kaydederken metni HTML/AST üzerinden yeniden üretmez. Girintiler, boşluklar, UTF-8 BOM ve orijinal
  satır sonları (`LF`, `CRLF`, `CR`) korunur. Kayıt işlemi, geçici dosya + `sync_all()` ile atomik
  olarak yapılır.
- **İsteğe bağlı (lazy-load) zengin içerik.** GFM tabloları, tıklanabilir görev kutuları, yerel ve
  uzak görseller, **Mermaid** diyagramları ve **KaTeX** formülleri (`$...$` ve `$$...$$`). Mermaid ve
  KaTeX yalnızca belgede kullanıldığında yüklenir; düz `.md` dosyalarında ekstra bellek harcamaz.
- **Çoklu sekme çalışma alanı.** Her sekmenin kendi izole Geri Al/İleri Al (Undo/Redo) geçmişi,
  imleç seçimi ve kaydırma konumu vardır. Sürükle-bırak dosya açma, Otomatik Kaydetme, Bul & Değiştir
  (`Ctrl/Cmd + F`) ve sekme/pencere kapanışında kaydedilmemiş değişiklik koruması içerir.
- **Varsayılan `.md` uygulaması ayarı.** **Ayarlar** içinden tek tıkla dosya ilişkilendirmesi
  yapabilirsiniz (Windows'ta yönetici izinsiz `OpenWithProgids` + Varsayılan Uygulamalar, Linux'ta
  `$APPIMAGE` destekli `.desktop` + `xdg-mime`, macOS'ta `.app` dosya ilişkilendirmesi).
- **Modern ve iki dilli arayüz.** Koyu, Açık ve Sistem temaları (tema değişince Mermaid diyagramları
  anında güncellenir) ile **Türkçe** ve **English** arayüz geçişi.

<details>
  <summary>Ekran görüntüsü: Canlı Önizleme (Live Preview) modu</summary>
  <br />
  <img src="docs/preview-live.png" alt="Markflow Canlı Önizleme modunda satır içi tablo, Mermaid diyagramı ve KaTeX formülü" />
</details>

## Klavye kısayolları

| İşlem | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Yeni sekme / Dosya aç | `Ctrl + N` / `Ctrl + O` | `Cmd + N` / `Cmd + O` |
| Kaydet / Farklı kaydet | `Ctrl + S` / `Ctrl + Shift + S` | `Cmd + S` / `Cmd + Shift + S` |
| Sekmeyi kapat / Sekme değiştir | `Ctrl + W` / `Ctrl + Tab` | `Cmd + W` / `Cmd + Tab` |
| Görünüm modu değiştir (Canlı / Bölünmüş / Kaynak) | `Ctrl + E` | `Cmd + E` |
| Bul ve değiştir | `Ctrl + F` | `Cmd + F` |
| Kalın / İtalik / Kod / Üstü çizili / Link | `Ctrl + B` / `I` / `` ` `` / `Shift+X` / `K` | `Cmd + B` / `I` / `` ` `` / `Shift+X` / `K` |
| Yazı boyutu büyüt / küçült / sıfırla | `Ctrl + +` / `-` / `0` | `Cmd + +` / `-` / `0` |
| Ayarlar | `Ctrl + ,` | `Cmd + ,` |

## Gizlilik

Markflow **%100 yerel** çalışır. Telemetri, analitik, hesap sistemi veya arka plan ağ isteği yoktur.
Ayarlarınız işletim sisteminizin standart uygulama yapılandırma dizininde (`settings.json`) saklanır.
Bir Markdown belgesi uzak görsel (`https://...`) içeriyorsa, bu görseller belge görüntülendiğinde
WebView tarafından yüklenir.

Markflow ağa yalnızca güncelleme için ve sen istediğinde bağlanır: **Ayarlar › Güncellemeler ›
Güncellemeleri Denetle** bu deponun GitHub Releases sayfasından küçük bir `latest.json` indirir.
İsteğe bağlı **Açılışta Denetle** seçeneği (varsayılan kapalı) aynı denetimi açılışta bir kez yapar.
Güncellemeler kurulmadan önce imzaları doğrulanır.

## Durum

Markflow aktif geliştirme aşamasındadır (`0.1.x`). Temel düzenleme, kayıpsız Rust dosya motoru,
hibrit modlar, çoklu sekme durumu, sürükle-bırak, isteğe bağlı Mermaid/KaTeX ve çoklu platform
CI/yayın iş akışları tamamlanmıştır.

Sıradaki planlananlar:
- İçindekiler (Outline / TOC) yan paneli
- Dışarıdan dosya değişikliği algılama ve yenileme çubuğu
- Yerel PDF yazdırma ve bağımsız HTML dışa aktarım
- GitHub tarzı Callout kutuları (`> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`)

## Kaynaktan derleme

Gereksinimler: [Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (kararlı) ve
[Tauri v2 platform gereksinimleri](https://v2.tauri.app/start/prerequisites/).

```bash
git clone https://github.com/Selimc1/Markflow.git
cd Markflow
npm install
npm run tauri dev      # geliştirme modunda çalıştır
npm run tauri build    # yerel kurulum paketlerini derle
```

Teknik mimari ve dizin yapısı için [ARCHITECTURE.md](ARCHITECTURE.md) dosyasına bakabilirsiniz.

## Katkıda bulunma ve geri bildirim

- Hata bulduysanız veya özellik öneriniz varsa
  [Selimc1/Markflow/issues](https://github.com/Selimc1/Markflow/issues) üzerinden bildirebilirsiniz.
- Kod ve dokümantasyon pull request'leri memnuniyetle karşılanır; önce [CONTRIBUTING.md](CONTRIBUTING.md)
  dosyasını okuyun.

## Teşekkürler ve bileşenler

- **Geliştirici:** [Selimc1](https://github.com/Selimc1).
- **Masaüstü çekirdeği & backend:** [Tauri v2](https://v2.tauri.app) ve [Rust](https://www.rust-lang.org).
- **Editör & arayüz:** [CodeMirror 6](https://codemirror.net) ve [Svelte 5](https://svelte.dev).
- **Render motorları:** [Marked](https://marked.js.org), [DOMPurify](https://github.com/cure53/DOMPurify),
  [Mermaid](https://mermaid.js.org) ve [KaTeX](https://katex.org).

## Lisans

Markflow, MIT Lisansı ([LICENSE](LICENSE)) kapsamında özgür yazılımdır.
