import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ir.gahshomar.planner',
  appName: 'گاه‌شمار',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#f8fafc',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_gahshomar',
      iconColor: '#2563eb',
    },
  },
};

export default config;
