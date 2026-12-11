import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment.js';

interface TokenResponse {
  token: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiBaseUrl}/auth`;

  readonly token = signal<string | null>(localStorage.getItem('token'));

  register(body: { email: string; username: string; password: string }) {
    return this.http.post<TokenResponse>(`${this.baseUrl}/register`, body);
  }

  login(body: { email: string; password: string }) {
    return this.http.post<TokenResponse>(`${this.baseUrl}/login`, body);
  }

  saveToken(token: string) {
    localStorage.setItem('token', token);
    this.token.set(token);
  }

  logout() {
    localStorage.removeItem('token');
    this.token.set(null);
    this.router.navigate(['/']);
  }

  isLoggedIn() {
    return this.token() !== null;
  }
}
