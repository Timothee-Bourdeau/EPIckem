import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment.js';

interface TokenResponse {
  token: string;
}

export interface CurrentUser {
  userId: string;
  email: string;
  username: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiBaseUrl}/auth`;

  readonly token = signal<string | null>(localStorage.getItem('token'));
  readonly currentUser = signal<CurrentUser | null>(null);

  constructor() {
    if (this.token()) {
      this.loadCurrentUser();
    }
  }

  register(body: { email: string; username: string; password: string }) {
    return this.http.post<TokenResponse>(`${this.baseUrl}/register`, body);
  }

  login(body: { email: string; password: string }) {
    return this.http.post<TokenResponse>(`${this.baseUrl}/login`, body);
  }

  saveToken(token: string) {
    localStorage.setItem('token', token);
    this.token.set(token);
    this.loadCurrentUser();
  }

  loadCurrentUser() {
    const token = this.token();
    if (!token) return;

    this.http
      .get<CurrentUser>(`${this.baseUrl}/me`, {
        headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
      })
      .subscribe({
        next: (user) => this.currentUser.set(user),
        error: () => this.currentUser.set(null),
      });
  }

  logout() {
    localStorage.removeItem('token');
    this.token.set(null);
    this.currentUser.set(null);
    this.router.navigate(['/']);
  }

  isLoggedIn() {
    return this.token() !== null;
  }
}
