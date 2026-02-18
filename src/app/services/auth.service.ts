import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Preferences } from '@capacitor/preferences';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private apiUrl = 'https://geo-patrol-server-production.up.railway.app';

  constructor(private http: HttpClient) {}

  register(data: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/register`, data);
  }

  login(data: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/login`, data);
  }

  // ==============================
  // TOKEN MANAGEMENT
  // ==============================

  async setToken(token: string) {
    await Preferences.set({
      key: 'auth_token',
      value: token
    });
  }

  async getToken(): Promise<string | null> {
    const { value } = await Preferences.get({
      key: 'auth_token'
    });
    return value;
  }

  async isLoggedIn(): Promise<boolean> {
    const token = await this.getToken();
    return token ? true : false;
  }

  async logout() {
    await Preferences.remove({
      key: 'auth_token'
    });
  }
}
