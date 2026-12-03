// Eski kurulum dosyalarının yeni derlemeyle karışmaması için bundle klasörünü temizler.
const fs = require("fs");
fs.rmSync("src-tauri/target/release/bundle/nsis", { recursive: true, force: true });
console.log("Eski kurulum dosyaları temizlendi.");
