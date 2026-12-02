// Lab uji kemampuan untuk dipasang di akun Apps Script milikmu sendiri.
// Tidak membaca akun, tidak menyimpan, dan tidak mengirim hasil ke server.
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Lab uji kemampuan situs')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
