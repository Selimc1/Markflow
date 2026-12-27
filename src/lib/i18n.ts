import type { EditorStrings } from "./editorStrings";
import type { Language } from "./types";

export interface Translations {
  newDoc: string;
  openFile: string;
  saveFile: string;
  settings: string;
  switchToLight: string;
  switchToDark: string;
  unsavedChanges: string;
  modeLive: string;
  modeSplit: string;
  modeSource: string;
  modeLiveFull: string;
  modeSplitFull: string;
  modeSourceFull: string;
  modeLiveDesc: string;
  modeSplitDesc: string;
  modeSourceDesc: string;
  editorViewMode: string;
  appearance: string;
  language: string;
  themeDark: string;
  themeLight: string;
  themeSystem: string;
  fontSize: string;
  readingWidth: string;
  fullWidth: string;
  showLineNumbers: string;
  showLineNumbersDesc: string;
  showStatusBar: string;
  showStatusBarDesc: string;
  autoSave: string;
  autoSaveDesc: string;
  words: string;
  chars: string;
  saved: string;
  opened: string;
  newTab: string;
  closeTab: string;
  dropHint: string;
  unsavedTitle: string;
  fileAssociation: string;
  setDefaultAppBtn: string;
  setDefaultAppDesc: string;
  defaultAppWinMsg: string;
  defaultAppLinuxMsg: string;
  defaultAppMacMsg: string;
  updates: string;
  currentVersion: string;
  checkUpdatesBtn: string;
  checkUpdatesOnStartup: string;
  checkUpdatesOnStartupDesc: string;
  updateChecking: string;
  updateNone: string;
  updateAvailable: string;
  updateInstallBtn: string;
  updateDownloading: string;
  updateFailed: string;
  updateInstallFailed: string;
  updateOpenSettingsPrompt: string;
  menu: string;
  recentFiles: string;
  clearRecent: string;
  saveAs: string;
  print: string;
  exportHtml: string;
  findReplace: string;
  reopenTab: string;
  fullscreen: string;
  untitled: string;
  line: string;
  column: string;
  save: string;
  saveAll: string;
  dontSave: string;
  cancel: string;
  ok: string;
  close: string;
  unsavedOne: string;
  unsavedMany: string;
  unsavedNote: string;
  changedTitle: string;
  changedDirty: string;
  changedOnSave: string;
  keepMine: string;
  loadDisk: string;
  overwrite: string;
  reloaded: string;
  openFailed: string;
  saveFailed: string;
  linkFailed: string;
  saveFailedMsg: string;
  saveClash: string;
  errOffice: string;
  errNotUtf8: string;
  errType: string;
  pasteNeedsFile: string;
  pasteTitle: string;
  exported: string;
  openSettings: string;
  later: string;
  restoreSession: string;
  restoreSessionDesc: string;
  showToolbar: string;
  showToolbarDesc: string;
  spellCheck: string;
  spellCheckDesc: string;
  fmtHeading: string;
  fmtBold: string;
  fmtItalic: string;
  fmtStrike: string;
  fmtCode: string;
  fmtLink: string;
  fmtImage: string;
  fmtBullet: string;
  fmtNumber: string;
  fmtTask: string;
  fmtQuote: string;
  fmtCodeBlock: string;
  fmtTable: string;
  fmtRule: string;
  fmtBar: string;
  /** Tooltips and labels inside the editor and preview. */
  editor: EditorStrings;
  /** CodeMirror's own texts (search panel). */
  phrases: Record<string, string>;
}

const en: Translations = {
  newDoc: "New Document (Ctrl/Cmd + N)",
  openFile: "Open File (Ctrl/Cmd + O)",
  saveFile: "Save File (Ctrl/Cmd + S)",
  settings: "Settings (Ctrl/Cmd + ,)",
  switchToLight: "Switch to Light Theme",
  switchToDark: "Switch to Dark Theme",
  unsavedChanges: "Unsaved changes",
  modeLive: "Live",
  modeSplit: "Split",
  modeSource: "Source",
  modeLiveFull: "Live Preview",
  modeSplitFull: "Split View",
  modeSourceFull: "Source Mode",
  modeLiveDesc: "Formatted document; raw syntax on active line",
  modeSplitDesc: "Raw Markdown on the left, live preview on the right",
  modeSourceDesc: "Pure plain-text Markdown with syntax highlighting",
  editorViewMode: "Editor View Mode",
  appearance: "Appearance",
  language: "Language",
  themeDark: "Dark",
  themeLight: "Light",
  themeSystem: "System",
  fontSize: "Font Size",
  readingWidth: "Reading Line Width",
  fullWidth: "Full Width",
  showLineNumbers: "Show Line Numbers",
  showLineNumbersDesc: "Display line numbers in the left gutter",
  showStatusBar: "Show Status Bar",
  showStatusBarDesc: "Word count, cursor position, and line ending (LF/CRLF)",
  autoSave: "Auto-Save",
  autoSaveDesc: "Automatically save opened files 1.5s after editing",
  words: "words",
  chars: "chars",
  saved: "Saved",
  opened: "Opened",
  newTab: "New Tab",
  closeTab: "Close Tab",
  dropHint: "Drop Markdown file to open",
  unsavedTitle: "Unsaved Changes",
  fileAssociation: "File Association",
  setDefaultAppBtn: "Set as Default .md App",
  setDefaultAppDesc: "Register Markflow to open .md and .markdown files automatically",
  defaultAppWinMsg: "Registered! If Windows prompts, select Markflow for .md in Default Apps.",
  defaultAppLinuxMsg: "Markflow is now registered as the default Markdown editor.",
  defaultAppMacMsg: "In Finder, right-click a .md file → Get Info → Open With → Markflow → Change All.",
  updates: "Updates",
  currentVersion: "Current version",
  checkUpdatesBtn: "Check for Updates",
  checkUpdatesOnStartup: "Check on Startup",
  checkUpdatesOnStartupDesc: "Contact GitHub Releases once at launch to look for a new version",
  updateChecking: "Checking for updates…",
  updateNone: "You're on the latest version.",
  updateAvailable: "Version {version} is available.",
  updateInstallBtn: "Download and Restart",
  updateDownloading: "Downloading update…",
  updateFailed: "Update check failed",
  updateInstallFailed: "Update could not be installed",
  updateOpenSettingsPrompt: "Markflow {version} is available. Open Settings to install it?",
  menu: "Menu",
  recentFiles: "Recent Files",
  clearRecent: "Clear list",
  saveAs: "Save As…",
  print: "Print / Save as PDF…",
  exportHtml: "Export as HTML…",
  findReplace: "Find and Replace",
  reopenTab: "Reopen Closed Tab",
  fullscreen: "Full Screen",
  untitled: "Untitled",
  line: "Ln",
  column: "Col",
  save: "Save",
  saveAll: "Save All",
  dontSave: "Don't Save",
  cancel: "Cancel",
  ok: "OK",
  close: "Close",
  unsavedOne: "Do you want to save the changes to “{name}”?",
  unsavedMany: "{count} documents have unsaved changes. Save them?",
  unsavedNote: "Your changes will be lost if you don't save them.",
  changedTitle: "File Changed on Disk",
  changedDirty: "Another program changed “{name}”, and you have unsaved changes here. Which version do you want to keep?",
  changedOnSave: "Another program changed “{name}” after you opened it. Saving now would overwrite those changes.",
  keepMine: "Keep Mine",
  loadDisk: "Load from Disk",
  overwrite: "Overwrite",
  reloaded: "Reloaded from disk",
  openFailed: "Could Not Open File",
  saveFailed: "Could Not Save",
  linkFailed: "Could not open the link",
  saveFailedMsg: "“{name}” could not be saved. Your changes are still here; try Save As to store them elsewhere.",
  saveClash: "“{name}” is open in another tab with unsaved changes. Save or close that tab first.",
  errOffice: "This is not a text file. It is a ZIP or Office document (for example Word or Excel) whose name ends in .md.",
  errNotUtf8: "This file is not UTF-8 text. It may be a binary file or use another encoding such as Windows-1254.",
  errType: "Markflow opens .md, .markdown, .mdown, .mkd and .txt files.",
  pasteNeedsFile: "Save the document first. Pasted images are stored in an “images” folder next to it.",
  pasteTitle: "Paste Image",
  exported: "Exported",
  openSettings: "Open Settings",
  later: "Later",
  restoreSession: "Reopen Last Files",
  restoreSessionDesc: "Open the files from last time when Markflow starts",
  showToolbar: "Show Formatting Bar",
  showToolbarDesc: "Buttons for bold, lists, tables and more",
  spellCheck: "Spell Check",
  spellCheckDesc: "Underline misspelled words in your system languages",
  fmtHeading: "Heading",
  fmtBold: "Bold (Ctrl/Cmd + B)",
  fmtItalic: "Italic (Ctrl/Cmd + I)",
  fmtStrike: "Strikethrough (Ctrl/Cmd + Shift + X)",
  fmtCode: "Inline code (Ctrl/Cmd + `)",
  fmtLink: "Link (Ctrl/Cmd + K)",
  fmtImage: "Image",
  fmtBullet: "Bulleted list",
  fmtNumber: "Numbered list",
  fmtTask: "Task list",
  fmtQuote: "Quote",
  fmtCodeBlock: "Code block",
  fmtTable: "Table",
  fmtRule: "Horizontal line",
  fmtBar: "Formatting",
  editor: {
    editImage: "Click to edit the image",
    editTable: "Click to edit the table",
    editHtml: "Click to edit the HTML",
    editDiagram: "Click to edit the diagram",
    editMath: "Click to edit the formula",
    linkHint: "Ctrl/Cmd + Click",
    rendering: "Rendering diagram…",
    mermaidError: "Mermaid syntax error",
    copy: "Copy",
    copied: "Copied",
  },
  phrases: {},
};

const tr: Translations = {
  newDoc: "Yeni Belge (Ctrl/Cmd + N)",
  openFile: "Dosya Aç (Ctrl/Cmd + O)",
  saveFile: "Kaydet (Ctrl/Cmd + S)",
  settings: "Ayarlar (Ctrl/Cmd + ,)",
  switchToLight: "Açık Temaya Geç",
  switchToDark: "Koyu Temaya Geç",
  unsavedChanges: "Kaydedilmemiş değişiklikler",
  modeLive: "Canlı",
  modeSplit: "Bölünmüş",
  modeSource: "Kaynak",
  modeLiveFull: "Canlı Önizleme",
  modeSplitFull: "Bölünmüş Ekran",
  modeSourceFull: "Kaynak Modu",
  modeLiveDesc: "Biçimlendirilmiş görünüm; imleç satırında ham kod",
  modeSplitDesc: "Solda ham Markdown, sağda canlı görsel önizleme",
  modeSourceDesc: "Sözdizimi renklendirmeli saf ham Markdown",
  editorViewMode: "Görünüm Modu",
  appearance: "Görünüm",
  language: "Dil / Language",
  themeDark: "Koyu",
  themeLight: "Açık",
  themeSystem: "Sistem",
  fontSize: "Yazı Boyutu",
  readingWidth: "Okuma Satır Genişliği",
  fullWidth: "Tam Genişlik",
  showLineNumbers: "Satır Numaralarını Göster",
  showLineNumbersDesc: "Sol kenar boşluğunda satır numaralarını gösterir",
  showStatusBar: "Durum Çubuğunu Göster",
  showStatusBarDesc: "Kelime sayısı, imleç konumu ve satır sonu (LF/CRLF)",
  autoSave: "Otomatik Kaydet",
  autoSaveDesc: "Açık dosyaları düzenlemeden 1.5 sn sonra otomatik kaydeder",
  words: "kelime",
  chars: "karakter",
  saved: "Kaydedildi",
  opened: "Açıldı",
  newTab: "Yeni Sekme",
  closeTab: "Sekmeyi Kapat",
  dropHint: "Açmak için Markdown dosyasını bırakın",
  unsavedTitle: "Kaydedilmemiş Değişiklikler",
  fileAssociation: "Dosya İlişkilendirme",
  setDefaultAppBtn: ".md Varsayılan Uygulaması Yap",
  setDefaultAppDesc: ".md ve .markdown dosyalarının otomatik olarak Markflow ile açılmasını sağlar",
  defaultAppWinMsg: "Kaydedildi! Açılan Windows Varsayılan Uygulamalar ekranında .md için Markflow'u seçebilirsin.",
  defaultAppLinuxMsg: "Markflow varsayılan Markdown düzenleyici olarak ayarlandı.",
  defaultAppMacMsg: "Finder'da bir .md dosyasına sağ tık → Bilgi Ver → Şununla Aç → Markflow → Tümünü Değiştir.",
  updates: "Güncellemeler",
  currentVersion: "Şu anki sürüm",
  checkUpdatesBtn: "Güncellemeleri Denetle",
  checkUpdatesOnStartup: "Açılışta Denetle",
  checkUpdatesOnStartupDesc: "Açılışta bir kez GitHub Releases'a bağlanıp yeni sürüm arar",
  updateChecking: "Güncellemeler denetleniyor…",
  updateNone: "En güncel sürümü kullanıyorsun.",
  updateAvailable: "{version} sürümü hazır.",
  updateInstallBtn: "İndir ve Yeniden Başlat",
  updateDownloading: "Güncelleme indiriliyor…",
  updateFailed: "Güncelleme denetlenemedi",
  updateInstallFailed: "Güncelleme kurulamadı",
  updateOpenSettingsPrompt: "Markflow {version} sürümü hazır. Kurmak için Ayarlar açılsın mı?",
  menu: "Menü",
  recentFiles: "Son Dosyalar",
  clearRecent: "Listeyi temizle",
  saveAs: "Farklı Kaydet…",
  print: "Yazdır / PDF Kaydet…",
  exportHtml: "HTML Olarak Dışa Aktar…",
  findReplace: "Bul ve Değiştir",
  reopenTab: "Kapatılan Sekmeyi Aç",
  fullscreen: "Tam Ekran",
  untitled: "Adsız",
  line: "Satır",
  column: "Sütun",
  save: "Kaydet",
  saveAll: "Tümünü Kaydet",
  dontSave: "Kaydetme",
  cancel: "İptal",
  ok: "Tamam",
  close: "Kapat",
  unsavedOne: "“{name}” dosyasındaki değişiklikler kaydedilsin mi?",
  unsavedMany: "{count} belgede kaydedilmemiş değişiklik var. Kaydedilsin mi?",
  unsavedNote: "Kaydetmezsen değişikliklerin kaybolur.",
  changedTitle: "Dosya Diskte Değişmiş",
  changedDirty: "Başka bir program “{name}” dosyasını değiştirmiş; burada da kaydedilmemiş değişikliklerin var. Hangisi kalsın?",
  changedOnSave: "Sen açtıktan sonra başka bir program “{name}” dosyasını değiştirmiş. Şimdi kaydedersen o değişiklikler silinir.",
  keepMine: "Benimki Kalsın",
  loadDisk: "Disktekini Aç",
  overwrite: "Üzerine Yaz",
  reloaded: "Diskten yenilendi",
  openFailed: "Dosya Açılamadı",
  saveFailed: "Kaydedilemedi",
  linkFailed: "Link açılamadı",
  saveFailedMsg: "“{name}” kaydedilemedi. Değişikliklerin hâlâ burada; Farklı Kaydet ile başka bir yere kaydedebilirsin.",
  saveClash: "“{name}” başka bir sekmede açık ve kaydedilmemiş değişiklikleri var. Önce o sekmeyi kaydet ya da kapat.",
  errOffice: "Bu bir metin dosyası değil. Adı .md ile biten bir ZIP ya da Office belgesi (örneğin Word veya Excel).",
  errNotUtf8: "Bu dosya UTF-8 metin değil. İkili bir dosya olabilir ya da Windows-1254 gibi başka bir kodlama kullanıyor olabilir.",
  errType: "Markflow .md, .markdown, .mdown, .mkd ve .txt dosyalarını açar.",
  pasteNeedsFile: "Önce belgeyi kaydet. Yapıştırılan görseller belgenin yanındaki “images” klasörüne konur.",
  pasteTitle: "Görsel Yapıştır",
  exported: "Dışa aktarıldı",
  openSettings: "Ayarları Aç",
  later: "Sonra",
  restoreSession: "Son Dosyaları Aç",
  restoreSessionDesc: "Markflow açılınca en son açık olan dosyaları açar",
  showToolbar: "Biçim Çubuğunu Göster",
  showToolbarDesc: "Kalın, liste, tablo ve benzeri düğmeler",
  spellCheck: "Yazım Denetimi",
  spellCheckDesc: "Yanlış yazılan kelimelerin altını sistem dillerine göre çizer",
  fmtHeading: "Başlık",
  fmtBold: "Kalın (Ctrl/Cmd + B)",
  fmtItalic: "İtalik (Ctrl/Cmd + I)",
  fmtStrike: "Üstü çizili (Ctrl/Cmd + Shift + X)",
  fmtCode: "Satır içi kod (Ctrl/Cmd + `)",
  fmtLink: "Link (Ctrl/Cmd + K)",
  fmtImage: "Görsel",
  fmtBullet: "Madde listesi",
  fmtNumber: "Numaralı liste",
  fmtTask: "Görev listesi",
  fmtQuote: "Alıntı",
  fmtCodeBlock: "Kod bloğu",
  fmtTable: "Tablo",
  fmtRule: "Yatay çizgi",
  fmtBar: "Biçimlendirme",
  editor: {
    editImage: "Görseli düzenlemek için tıkla",
    editTable: "Tabloyu düzenlemek için tıkla",
    editHtml: "HTML'i düzenlemek için tıkla",
    editDiagram: "Diyagramı düzenlemek için tıkla",
    editMath: "Formülü düzenlemek için tıkla",
    linkHint: "Ctrl/Cmd + Tık",
    rendering: "Diyagram çiziliyor…",
    mermaidError: "Mermaid yazım hatası",
    copy: "Kopyala",
    copied: "Kopyalandı",
  },
  phrases: {
    "Find": "Bul",
    "Replace": "Değiştir",
    "next": "sonraki",
    "previous": "önceki",
    "all": "tümü",
    "match case": "büyük/küçük harf",
    "by word": "tam kelime",
    "regexp": "regexp",
    "replace": "değiştir",
    "replace all": "tümünü değiştir",
    "close": "kapat",
    "current match": "geçerli eşleşme",
    "on line": "satır",
    "replaced match on line $": "$ satırındaki eşleşme değiştirildi",
    "replaced $ matches": "$ eşleşme değiştirildi",
  },
};

export function getTranslations(lang: Language): Translations {
  return lang === "tr" ? tr : en;
}

/** Replaces `{name}` placeholders. */
export function format(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key) => String(values[key] ?? whole));
}

/** Turns an error from the Rust side into a sentence in the chosen language. */
export function describeError(error: unknown, t: Translations): string {
  const text = error instanceof Error ? error.message : String(error);
  if (text === "E_OFFICE") return t.errOffice;
  if (text === "E_NOT_UTF8") return t.errNotUtf8;
  return text;
}
