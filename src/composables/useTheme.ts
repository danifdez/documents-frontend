import { ref, watch, onUnmounted } from 'vue';

export type ThemeMode = 'light' | 'dark' | 'system';

const themeMode = ref<ThemeMode>('system');

function getEffectiveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode;
}

function applyTheme(mode: ThemeMode) {
  const effective = getEffectiveTheme(mode);
  document.documentElement.classList.toggle('dark', effective === 'dark');
}

export function useTheme() {
  let mediaQuery: MediaQueryList | null = null;
  let mediaHandler: ((e: MediaQueryListEvent) => void) | null = null;

  const initTheme = async () => {
    if (window.electronAPI?.getSettings) {
      const settings = await window.electronAPI.getSettings();
      themeMode.value = (settings?.theme as ThemeMode) || 'system';
    }

    applyTheme(themeMode.value);

    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaHandler = () => {
      if (themeMode.value === 'system') {
        applyTheme('system');
      }
    };
    mediaQuery.addEventListener('change', mediaHandler);
  };

  const setTheme = (mode: ThemeMode) => {
    themeMode.value = mode;
    applyTheme(mode);
  };

  watch(themeMode, (newMode) => {
    applyTheme(newMode);
  });

  onUnmounted(() => {
    if (mediaQuery && mediaHandler) {
      mediaQuery.removeEventListener('change', mediaHandler);
    }
  });

  return {
    themeMode,
    initTheme,
    setTheme,
  };
}

// Canvas previews need to repaint when the application changes theme.
export function watchThemeClass(repaint: () => void) {
  const root = document.documentElement;
  let dark = root.classList.contains('dark');
  const observer = new MutationObserver(() => {
    const current = root.classList.contains('dark');
    if (dark === current) return;
    dark = current;
    repaint();
  });
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  onUnmounted(() => observer.disconnect());
}
