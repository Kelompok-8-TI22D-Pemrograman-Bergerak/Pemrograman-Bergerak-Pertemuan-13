import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ToastController, IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, RouterModule],
})
export class RegisterPage {

  username        = '';
  password        = '';
  confirmPassword = '';
  showPassword    = false;
  showConfirm     = false;
  isLoading       = false;

  constructor(
    private auth:      AuthService,
    private router:    Router,
    private toastCtrl: ToastController
  ) {}

  async register() {
    // Validasi form
    if (!this.username || !this.password) {
      await this.showToast('Username dan password wajib diisi.', 'warning');
      return;
    }
    if (this.password.length < 6) {
      await this.showToast('Password minimal 6 karakter.', 'warning');
      return;
    }
    if (this.password !== this.confirmPassword) {
      await this.showToast('Konfirmasi password tidak cocok.', 'warning');
      return;
    }

    this.isLoading = true;

    this.auth.register({ username: this.username, password: this.password }).subscribe({
      next: async (res) => {
        await this.showToast('Berhasil Daftar! Silakan Login.', 'success');
        this.router.navigate(['/login']);
        this.isLoading = false;
      },
      error: async (err) => {
        await this.showToast(err.error?.error || 'Gagal Daftar', 'danger');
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