import { CapacitorConfig } from '@capacitor/cli';

/**
 * NeuralDash Studio — Capacitor Android Config
 *
 * ─── Development ─────────────────────────────────────────────────────────────
 * Set CAPACITOR_SERVER_URL before running cap sync:
 *
 *   Android emulator:  CAPACITOR_SERVER_URL=http://10.0.2.2:3000
 *   Physical device:   CAPACITOR_SERVER_URL=http://192.168.x.x:3000
 *
 *   npm run sync:android
 *   npm run run:android
 *
 * ─── Production ──────────────────────────────────────────────────────────────
 * 1. Build the web app with static export:
 *    - In apps/web/next.config.js temporarily add:  output: 'export'
 *    - cd apps/web && npm run build
 *    - Output is in apps/web/out/
 *
 * 2. Sync and build:
 *    cd apps/mobile
 *    NODE_ENV=production cap sync android
 *    cap build android   (or open in Android Studio for signing)
 *
 * ─── TWA alternative ─────────────────────────────────────────────────────────
 * If you deploy the web app publicly, you can use a Trusted Web Activity (TWA)
 * instead of bundling the web code. See ANDROID.md for instructions.
 */

const DEV_SERVER_URL = process.env.CAPACITOR_SERVER_URL ?? 'http://10.0.2.2:3000';
const IS_PRODUCTION  = process.env.NODE_ENV === 'production';

const config: CapacitorConfig = {
  appId:   'com.neuraldash.studio',
  appName: 'NeuralDash Studio',

  // webDir points to the static Next.js export output.
  // Only used when the server block is absent (production builds).
  webDir: '../web/out',

  bundledWebRuntime: false,

  // In development, proxy to the running Next.js dev server.
  // Removed in production so the bundled web assets are used instead.
  ...(!IS_PRODUCTION ? {
    server: {
      url:             DEV_SERVER_URL,
      cleartext:       true,
      allowNavigation: [
        '10.0.2.*',
        '192.168.*',
        '172.16.*',
        'localhost',
        '127.0.0.1',
      ],
    },
  } : {}),

  android: {
    minSdkVersion:    26,     // Android 8.0+
    targetSdkVersion: 34,     // Android 14
    // For release builds, provide a keystore:
    //   keytool -genkey -v -keystore release.keystore -alias neuraldash \
    //           -keyalg RSA -keysize 2048 -validity 10000
    buildOptions: {
      keystorePath:  'release.keystore',
      keystoreAlias: 'neuraldash',
      // keystorePassword and keystoreAliasPassword come from env vars:
      // KEYSTORE_PASSWORD and KEY_PASSWORD
    },
  },

  plugins: {
    SplashScreen: {
      launchShowDuration:        1500,
      launchAutoHide:            true,
      backgroundColor:           '#07070E',
      androidSplashResourceName: 'splash',
      showSpinner:               false,
      androidScaleType:          'CENTER_CROP',
    },
    StatusBar: {
      // Dark style = light icons on dark background
      style:           'Dark',
      backgroundColor: '#07070E',
      overlaysWebView: false,
    },
    Keyboard: {
      resize:             'body',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
