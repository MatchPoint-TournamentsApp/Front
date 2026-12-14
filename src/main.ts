import { initI18n } from './app/core/i18n';

// Primero el idioma (y sus traducciones); después se carga la app, para que todo se calcule ya en ese idioma.
initI18n()
  .then(async () => {
    const [{ bootstrapApplication }, { appConfig }, { App }] = await Promise.all([
      import('@angular/platform-browser'), import('./app/app.config'), import('./app/app'),
    ]);
    await bootstrapApplication(App, appConfig);
  })
  .catch((err) => console.error(err));
