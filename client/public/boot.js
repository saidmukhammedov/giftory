try {
  if (localStorage.getItem('giftory_theme') === 'dark') document.documentElement.classList.add('dark');
  document.documentElement.lang = localStorage.getItem('giftory_lang') || 'en';
} catch (e) {}
document.addEventListener('DOMContentLoaded', function () {
  try {
    var late = { uz: ['Uzoq yuklanyaptimi?', 'Sahifani yangilang'], ru: ['Долго загружается?', 'Обновите страницу'] }[document.documentElement.lang];
    var p = document.querySelector('.boot-late');
    if (late && p) {
      p.firstChild.nodeValue = late[0] + ' ';
      p.lastChild.textContent = late[1];
    }
  } catch (e) {}
});
