import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { Login } from './pages/auth/login/login';
import { Register } from './pages/auth/register/register';
import { Legal } from './pages/legal/legal';
import { LEGAL_PAGES } from './pages/legal/legal-content';
import { Tournaments } from './pages/tournaments/tournaments';

export const routes: Routes = [
  { path: '', component: Home, title: 'Epickem' },
  { path: 'login', component: Login, title: 'Login | Epickem' },
  { path: 'register', component: Register, title: 'Register | Epickem' },
  { path: 'tournois', component: Tournaments, title: 'Tournois | Epickem' },
  ...LEGAL_PAGES.map((page) => ({
    path: page.path,
    component: Legal,
    title: `${page.title} | Epickem`,
    data: { content: page },
  })),
];
