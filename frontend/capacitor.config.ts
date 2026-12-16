import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ma.usmba.encgfes.erp',
  appName: 'ENCG Fès ERP',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // When running in production APK, API calls target https://erp.irsale.fr/api (via VITE_API_URL)
    // and navigation stays inside the bundled fast native WebView.
    allowNavigation: ['erp.irsale.fr', '*.encg-fes.ac.ma'],
  },
  android: {
    backgroundColor: '#0c2340',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    adjustMarginsForEdgeToEdge: 'force',
  },
};

export default config;
