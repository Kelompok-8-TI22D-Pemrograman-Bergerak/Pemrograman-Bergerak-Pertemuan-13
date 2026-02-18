import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ToastController, IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, RouterModule],
})
export class LoginPage {

  username     = '';
  password     = '';
  showPassword = false;
  isLoading    = false;

  constructor(
    private auth:      AuthService,
    private router:    Router,
    private toastCtrl: ToastController
  ) {}

  async ngOnInit() {
    const logged = await this.auth.isLoggedIn();

    if (logged) {
      this.router.navigate(['/home']);
    }
  }
  
  async login() {
    if (!this.username || !this.password) {
      await this.showToast('Username dan password wajib diisi.', 'warning');
      return;
    }

    this.isLoading = true;

    this.auth.login({ username: this.username, password: this.password }).subscribe({
      next: async (res) => {
        // Simpan token JWT ke storage
        await this.auth.setToken(res.token);

        await this.showToast('Login Berhasil!', 'success');
        this.router.navigate(['/home']);

        this.isLoading = false;
      },
      error: async (err) => {
        await this.showToast(err.error?.error || 'Gagal Login', 'danger');
        this.isLoading = false;
      }
    });
  }

  private async showToast(message: string, color: 'success' | 'danger' | 'warning' | 'primary' = 'primary') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      position: 'top',
      color,
    });
    await toast.present();
  }
}