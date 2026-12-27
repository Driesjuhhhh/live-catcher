// Runs inside the Twitch page: makes a background tab look visible and resumes paused video.
(() => {
  // The player reads these when it starts: begin unmuted, keeping a volume you chose yourself.
  localStorage.setItem('video-muted', '{"default":false}');
  if (!(Number(localStorage.getItem('volume')) > 0)) localStorage.setItem('volume', '0.5');

  const realHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;

  Object.defineProperties(document, {
    hidden: { get: () => false },
    visibilityState: { get: () => 'visible' },
    hasFocus: { value: () => true },
  });
  for (const type of ['visibilitychange', 'webkitvisibilitychange']) {
    window.addEventListener(type, (e) => e.stopImmediatePropagation(), true);
  }

  // Claims the channel points bonus chest as soon as it shows up.
  // shortcut: relies on Twitch's class name; if chests stay unclaimed, check this selector first.
  setInterval(() => document.querySelector('.claimable-bonus__icon')?.closest('button')?.click(), 5000);

  // Only while the tab is really in the background, so pausing by hand still works.
  setInterval(() => {
    if (!realHidden.call(document)) return;
    const video = document.querySelector('video');
    if (!video) return;
    // Unmuting without a prior click makes Chrome pause the video, so only unmute once the page has had one.
    if (video.muted && navigator.userActivation.hasBeenActive) video.muted = false;
    if (video.paused) video.play().catch(() => {});
  }, 5000);
})();
