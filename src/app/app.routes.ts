import { Routes } from '@angular/router';
export const routes: Routes = [
   {
      path: '',
      loadComponent: () => import('./shared/tabs.shared').then( m => m.TabsMenu ),
      children: [
         {
            path: '',
            pathMatch: 'full',
            redirectTo: 'home',
         },
         {
            path: 'home',
            loadComponent: () => import('./home/home.stack').then( m => m.HomeStack ),
            children: [
               {
                  path: '',
                  loadComponent: () => import('./home/screens/home.screen').then( m => m.HomeScreen ),
               },
               {
                  path: 'scan',
                  data: { base: '/home' },
                  loadComponent: () => import('./transfer/screens/scan.screen').then( m => m.ScanScreen ),
               },
               {
                  path: 'scan/review',
                  loadComponent: () => import('./transfer/screens/review.screen').then( m => m.ReviewScreen ),
               },
               {
                  // The same screen as in Ajustes, opened from the person form without changing tab.
                  path: 'blood-types',
                  loadComponent: () => import('./settings/screens/blood-types.screen').then( m => m.BloodTypesScreen ),
               },
               {
                  path: 'person/new',
                  loadComponent: () => import('./person/screens/person.form.screen').then( m => m.PersonFormScreen ),
               },
               {
                  path: 'person/:id/edit',
                  loadComponent: () => import('./person/screens/person.form.screen').then( m => m.PersonFormScreen ),
               },
               {
                  path: 'person/:id/share',
                  loadComponent: () => import('./transfer/screens/share-qr.screen').then( m => m.ShareQrScreen ),
               },
               {
                  path: 'person/:id',
                  loadComponent: () => import('./person/screens/person.screen').then( m => m.PersonScreen ),
               },
            ]
         },
         {
            path: 'settings',
            loadComponent: () => import('./settings/settings.stack').then( m => m.SettingsStack ),
            children: [
               {
                  path:'',
                  loadComponent: () => import('./settings/screens/settings.screen').then( m => m.SettingsScreen ),
               },
               {
                  path: 'blood-types',
                  loadComponent: () => import('./settings/screens/blood-types.screen').then( m => m.BloodTypesScreen ),
               },
               {
                  path: 'app',
                  loadComponent: () => import('./settings/screens/share-app.screen').then( m => m.ShareAppScreen ),
               },
               {
                  path: 'share',
                  loadComponent: () => import('./transfer/screens/share-select.screen').then( m => m.ShareSelectScreen ),
               },
               {
                  path: 'share/qr',
                  loadComponent: () => import('./transfer/screens/share-qr.screen').then( m => m.ShareQrScreen ),
               },
               {
                  path: 'scan',
                  data: { base: '/settings' },
                  loadComponent: () => import('./transfer/screens/scan.screen').then( m => m.ScanScreen ),
               },
               {
                  path: 'scan/review',
                  data: { base: '/settings' },
                  loadComponent: () => import('./transfer/screens/review.screen').then( m => m.ReviewScreen ),
               },
            ]
         }
      ],
   },
];