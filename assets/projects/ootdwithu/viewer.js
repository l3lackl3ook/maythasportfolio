const viewer = document.querySelector('#photo-viewer');
document.querySelectorAll('.photo-link').forEach(button => {
  button.addEventListener('click', () => {
    const photo = button.querySelector('img');
    const full = viewer.querySelector('img');
    full.src = photo.currentSrc || photo.src;
    full.alt = photo.alt;
    viewer.querySelector('p').textContent = photo.alt;
    viewer.showModal();
  });
});
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
