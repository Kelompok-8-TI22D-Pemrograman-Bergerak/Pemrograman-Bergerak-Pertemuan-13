import { Component } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';

import { LaporanService } from '../services/laporan.service';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-history',
  templateUrl: './history.page.html',
  standalone: true,
  imports: [IonicModule, CommonModule]
})
export class HistoryPage {

  laporanList: any[] = [];

  constructor(
    private laporanService: LaporanService,
    private authService: AuthService
  ) {}

  async ionViewWillEnter() {

    const token = await this.authService.getToken();

    if (!token) return;

    this.laporanService.getHistory(token)
      .subscribe((data:any) => {
        this.laporanList = data;
      });
  }

}
