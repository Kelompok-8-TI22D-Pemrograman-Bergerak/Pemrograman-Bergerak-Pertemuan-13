import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class LaporanService {

  private API_URL = 'https://geo-patrol-server-production.up.railway.app';

  constructor(private http: HttpClient) {}

  kirimLaporan(formData: FormData, token: string): Observable<any> {

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.post(
      `${this.API_URL}/laporan`,
      formData,
      { headers }
    );
  }

  getHistory(token: string): Observable<any> {

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.get(
      `${this.API_URL}/laporan`,
      { headers }
    );
  }
}
