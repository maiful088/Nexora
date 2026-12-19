// NEXORA — Home Video Background Controller
// DR.3.4: Play only while Home is visible.

const SECTION_SELECTOR = '[data-page="home"]';
const VIDEO_SELECTOR = '.home-bg-video';
const FALLBACK_CLASS = 'home-video-fallback';

function isHomeHidden(section) {
  return section.hidden ||
    section.getAttribute('aria-hidden') === 'true';
}

function setFallback(section, enabled) {
  section.classList.toggle(FALLBACK_CLASS, enabled);
}

async function playVideo(video, section) {
  if (isHomeHidden(section)) {
    video.pause();
    return;
  }

  try {
    await video.play();

    if (isHomeHidden(section)) {
      video.pause();
      return;
    }

    setFallback(section, false);
  } catch {
    setFallback(section, true);
  }
}

export function initHomeVideo() {
  const section = document.querySelector(SECTION_SELECTOR);
  if (!section) return;

  const video = section.querySelector(VIDEO_SELECTOR);
  if (!video) return;

  const motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  );

  video.addEventListener('error', () => {
    setFallback(section, true);
  });

  if (motionQuery.matches) {
    video.pause();
    setFallback(section, true);
    return;
  }

  if (!isHomeHidden(section)) {
    playVideo(video, section);
  } else {
    video.pause();
  }

  const observer = new MutationObserver(() => {
    if (isHomeHidden(section) || motionQuery.matches) {
      video.pause();
    } else {
      playVideo(video, section);
    }
  });

  observer.observe(section, {
    attributes: true,
    attributeFilter: ['hidden', 'aria-hidden']
  });
}
