import { ApplicationConfig, provideBrowserGlobalErrorListeners, LOCALE_ID } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withNavigationErrorHandler } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import localeEnGb from '@angular/common/locales/en-GB';
import localePt from '@angular/common/locales/pt-PT';
import localeCa from '@angular/common/locales/ca';
import { lang, NG_LOCALE } from './core/i18n';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth';
import { reloadOnChunkError } from './core/chunk-reload';

registerLocaleData(localeEs);
registerLocaleData(localeEnGb);
registerLocaleData(localePt);
registerLocaleData(localeCa);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      withNavigationErrorHandler(reloadOnChunkError)),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: LOCALE_ID, useValue: NG_LOCALE[lang()] },
  ],
};
