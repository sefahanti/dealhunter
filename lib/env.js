// Ayarlar bilgisayarında .env dosyasından, canlıda ortam değişkenlerinden okunur.
try {
  process.loadEnvFile();
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
