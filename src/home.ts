import { mountHero } from './hero';
import { mountScrollProgress } from './scroll-progress';
import { mountThemeToggle } from './theme';

const toggle = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
if (!toggle) throw new Error('Missing theme toggle');

const visual = document.querySelector<HTMLElement>('[data-hero]');
if (!visual) throw new Error('Missing hero');

const stopTheme = mountThemeToggle(toggle);
const cleanupHero = mountHero(visual);
const cleanupScroll = mountScrollProgress();

window.addEventListener(
  'pagehide',
  () => {
    stopTheme();
    cleanupHero();
    cleanupScroll();
  },
  { once: true },
);
