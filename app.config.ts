import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * One codebase, two sites. The player app is the default; KHELAHOK_SITE=owner
 * builds the turf owner website from the screens in src/owner/routes.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const app = config as ExpoConfig;
  if (process.env.KHELAHOK_SITE !== 'owner') return app;
  return {
    ...app,
    name: 'KhelaHok for turf owners',
    plugins: app.plugins?.map((p) => (p === 'expo-router' ? ['expo-router', { root: 'src/owner/routes', asyncRoutes: false }] : p)) as ExpoConfig['plugins'],
  };
};
