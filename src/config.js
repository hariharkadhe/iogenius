const normalizeUrl = (url) => (url || '').trim().replace(/\/+$/, '');

export const isNativeApp = () => {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
};

export const getStoredApiUrl = () => {
  try {
    return normalizeUrl(localStorage.getItem('iogenius_api_url') || '');
  } catch {
    return '';
  }
};

export const setStoredApiUrl = (url) => {
  try {
    const clean = normalizeUrl(url);
    if (clean) {
      localStorage.setItem('iogenius_api_url', clean);
    } else {
      localStorage.removeItem('iogenius_api_url');
    }
  } catch (e) {
    console.error('Failed to save API URL:', e);
  }
};

export const getApiBaseUrl = () => {
  const stored = getStoredApiUrl();
  if (stored) return stored;

  const envUrl = normalizeUrl(import.meta.env.VITE_API_BASE_URL || '');
  if (envUrl) return envUrl;

  if (isNativeApp()) {
    // Android emulator routes 10.0.2.2 -> host machine localhost:8000.
    // On a physical phone, open Server Settings in the app and set your deployed https:// URL or PC LAN IP.
    return 'http://10.0.2.2:8000';
  }

  if (typeof window !== 'undefined') {
    const { hostname, port, protocol } = window.location;
    if (port === '5173' || port === '4173') {
      return `${protocol}//${hostname}:8000`;
    }
    // Production website served alongside backend (Docker/Render) -> same-origin
    return '';
  }

  return 'http://localhost:8000';
};

export const apiUrl = (path) => {
  const base = getApiBaseUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${cleanPath}`;
};
