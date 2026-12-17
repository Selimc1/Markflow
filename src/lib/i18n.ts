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
  unsavedPrompt: string;
  unsavedWindowPrompt: string;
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
  updateUnsavedPrompt: string;
  updateOpenSettingsPrompt: string;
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
  unsavedPrompt: "has unsaved changes. Close without saving?",
  unsavedWindowPrompt: "You have unsaved changes in open tabs. Exit Markflow without saving?",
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
  updateUnsavedPrompt: "Some tabs have unsaved changes. Markflow will restart to install the update and those changes will be lost. Install anyway?",
  updateOpenSettingsPrompt: "Markflow {version} is available. Open Settings to install it?",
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
  unsavedPrompt: "dosyasında kaydedilmemiş değişiklikler var. Kaydetmeden kapatılsın mı?",
  unsavedWindowPrompt: "Açık sekmelerde kaydedilmemiş değişiklikler var. Kaydetmeden çıkılsın mı?",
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
  updateUnsavedPrompt: "Bazı sekmelerde kaydedilmemiş değişiklikler var. Markflow güncellemeyi kurmak için yeniden başlayacak ve bu değişiklikler kaybolacak. Yine de kurulsun mu?",
  updateOpenSettingsPrompt: "Markflow {version} sürümü hazır. Kurmak için Ayarlar açılsın mı?",
};

export function getTranslations(lang: Language): Translations {
  return lang === "tr" ? tr : en;
}
