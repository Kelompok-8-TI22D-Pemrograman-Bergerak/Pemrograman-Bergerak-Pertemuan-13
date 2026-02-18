import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  ViewChild,
  NgZone,
  ChangeDetectorRef
} from '@angular/core';

import {
  IonicModule,
  AlertController,
  LoadingController,
  ToastController,
  Platform
} from '@ionic/angular';

import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { trigger, transition, style, animate } from '@angular/animations';

import { Geolocation } from '@capacitor/geolocation';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { GoogleMap } from '@capacitor/google-maps';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';

import { LaporanService } from '../services/laporan.service';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';
import { Router } from '@angular/router';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [IonicModule, CommonModule, FormsModule, DecimalPipe],
  animations: [
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'scale(0.96)' }),
        animate('350ms cubic-bezier(0.16,1,0.3,1)',
          style({ opacity: 1, transform: 'scale(1)' }))
      ])
    ])
  ]
})
export class HomePage implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild('mapEl')      mapElRef!: ElementRef<HTMLElement>;
  @ViewChild('mapSection') mapSectionRef!: ElementRef<HTMLElement>;

  map!: GoogleMap;
  isNative = Capacitor.isNativePlatform();

  latitude  = 0;
  longitude = 0;
  noResi    = '';
  capturedImage?: string;

  isLoading  = false;
  statusStep: 'idle'|'locating'|'scanning'|'photo'|'uploading'|'done' = 'idle';

  private markerId?: string;
  private mapReady = false;

  private readonly ZONA_LAT    = -6.80428;
  private readonly ZONA_LNG    = 108.52353;
  private readonly ZONA_RADIUS = 100;
  private readonly MOBILE_MAP_H = 240;

  constructor(
    private laporanService: LaporanService,
    private authService:    AuthService,
    private alertCtrl:      AlertController,
    private loadingCtrl:    LoadingController,
    private toastCtrl:      ToastController,
    private platform:       Platform,
    private zone:           NgZone,
    private cdr:            ChangeDetectorRef,
    private router:         Router
  ) {}

  async ngOnInit() {
    
  }

  async ngAfterViewInit() {
    await this.platform.ready();
    await this.setupStatusBar();
    await this.sleep(this.isNative ? 500 : 100);
    await this.initMap();
    await this.ambilLokasi();
  }

  ngOnDestroy() {
    this.map?.destroy();
  }

  // ================= STATUS BAR =================
  private async setupStatusBar() {
    if (!this.isNative) return;
    try {
      const { StatusBar, Style } = await import('@capacitor/status-bar');
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setStyle({ style: Style.Dark });
      // PERBAIKAN: warna diubah sesuai background app
      await StatusBar.setBackgroundColor({ color: '#060b14' });
    } catch (e) {
      console.warn('StatusBar:', e);
    }
  }

  // ================= MAP =================
  async initMap() {
    const mapEl  = this.mapElRef.nativeElement;
    const section = this.mapSectionRef.nativeElement;

    let w: number;
    let h: number;

    if (this.isNative) {
      w = window.screen.width;
      h = this.MOBILE_MAP_H;
    } else {
      w = section.offsetWidth || window.innerWidth * 0.52;
      h = section.offsetHeight || (window.innerHeight - 54);
    }

    mapEl.style.width   = `${w}px`;
    mapEl.style.height  = `${h}px`;
    mapEl.style.display = 'block';
    // PERBAIKAN: pastikan element map sendiri transparan
    mapEl.style.backgroundColor = 'transparent';

    this.cdr.detectChanges();
    await this.sleep(30);

    try {
      this.map = await GoogleMap.create({
        id: 'geopatrol-map',
        element: mapEl,
        apiKey: environment.googleMapsApiKey,
        config: {
          center: { lat: this.ZONA_LAT, lng: this.ZONA_LNG },
          zoom: 17,
          mapTypeId: 'satellite',
        },
        forceCreate: true,
      });

      await this.addZonaMarker();
      await this.addZonaCircle();
      this.mapReady = true;

    } catch (err) {
      console.error('Map init error:', err);
    }
  }

  private async addZonaMarker() {
    await this.map.addMarker({
      coordinate: { lat: this.ZONA_LAT, lng: this.ZONA_LNG },
      title:   'Lokasi Target',
      snippet: 'Zona Pengiriman',
    });
  }

  private async addZonaCircle() {
    try {
      await (this.map as any).addCircles([{
        center:        { lat: this.ZONA_LAT, lng: this.ZONA_LNG },
        radius:        this.ZONA_RADIUS,
        strokeColor:   '#10b981',
        strokeOpacity: 0.85,
        strokeWeight:  2,
        fillColor:     '#10b981',
        fillOpacity:   0.15,
      }]);
    } catch (e) {
      console.warn('addCircles:', e);
    }
  }

  private async refreshMarker() {
    if (!this.mapReady) return;
    try {
      if (this.markerId) {
        await this.map.removeMarker(this.markerId);
        this.markerId = undefined;
      }
      if (this.latitude === 0 && this.longitude === 0) return;
      this.markerId = await this.map.addMarker({
        coordinate: { lat: this.latitude, lng: this.longitude },
        title: 'Posisi Kurir',
      });
    } catch (e) {
      console.warn('refreshMarker:', e);
    }
  }

  // ================= STEP HELPER =================
  isStepDone(step: string): boolean {
    if (step === 'locating') return this.latitude !== 0;
    if (step === 'scanning') return this.noResi.length >= 6;
    if (step === 'photo')    return !!this.capturedImage;
    return false;
  }

  isFormReady(): boolean {
    return this.latitude !== 0
      && this.noResi.length >= 6
      && !!this.capturedImage
      && this.getDistance(this.latitude, this.longitude, this.ZONA_LAT, this.ZONA_LNG) <= this.ZONA_RADIUS;
  }

  get stepLabel(): string {
    const m: Record<string, string> = {
      idle:      'Siap',
      locating:  'GPS...',
      scanning:  'Scan...',
      photo:     'Foto...',
      uploading: 'Upload...',
      done:      'Selesai ✓',
    };
    return m[this.statusStep] ?? 'Siap';
  }

  // ================= GPS =================
  async ambilLokasi() {
    this.statusStep = 'locating';
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12000,
      });
      this.zone.run(() => {
        this.latitude  = pos.coords.latitude;
        this.longitude = pos.coords.longitude;
      });
      await this.refreshMarker();
      await this.showToast('Lokasi diperbarui ✓', 'success');
    } catch {
      await this.showToast('Gagal mendapatkan GPS', 'danger');
    }
    this.statusStep = 'idle';
  }

  // ================= BARCODE =================
  async scanBarcode() {
    this.statusStep = 'scanning';
    try {
      const { barcodes } = await BarcodeScanner.scan();
      if (barcodes.length > 0) {
        this.noResi = barcodes[0].rawValue ?? '';
        await this.showToast('Resi berhasil discan ✓', 'success');
      }
    } catch {
      await this.showToast('Scan dibatalkan', 'primary');
    }
    this.statusStep = 'idle';
  }

  // ================= FOTO =================
  async ambilFoto() {
    this.statusStep = 'photo';
    try {
      const image = await Camera.getPhoto({
        quality:       85,
        resultType:    CameraResultType.Uri,
        source:        CameraSource.Camera,
        saveToGallery: false,
      });
      this.capturedImage = image.webPath!;
    } catch {
      await this.showToast('Foto dibatalkan', 'primary');
    }
    this.statusStep = 'idle';
  }

  // ================= VALIDASI =================
  private async validasi(): Promise<boolean> {
    if (!this.noResi || this.noResi.length < 6) {
      await this.showAlert('Resi Tidak Valid', 'Nomor resi minimal 6 karakter.');
      return false;
    }
    if (!this.capturedImage) {
      await this.showAlert('Foto Belum Ada', 'Silakan ambil foto bukti pengiriman.');
      return false;
    }
    const dist = this.getDistance(this.latitude, this.longitude, this.ZONA_LAT, this.ZONA_LNG);
    if (dist > this.ZONA_RADIUS) {
      await this.showAlert(
        'Di Luar Jangkauan',
        `Anda berada ${Math.round(dist)}m dari lokasi. Maksimal jarak 100m.`
      );
      return false;
    }
    return true;
  }

  // ================= UPLOAD =================
  async prosesPengiriman() {
    if (!(await this.validasi())) return;

    this.isLoading  = true;
    this.statusStep = 'uploading';

    const loading = await this.loadingCtrl.create({
      message: 'Mengunggah laporan...',
      spinner: 'crescent',
    });
    await loading.present();

    try {
      const token = await this.authService.getToken();
      if (!token) throw new Error('No token');

      const blob = await (await fetch(this.capturedImage!)).blob();
      const formData = new FormData();
      formData.append('foto',      blob, `foto_${Date.now()}.jpg`);
      formData.append('no_resi',   this.noResi);
      formData.append('latitude',  this.latitude.toString());
      formData.append('longitude', this.longitude.toString());
      formData.append('status',    'Terkirim');

      await new Promise<void>((resolve, reject) => {
        this.laporanService.kirimLaporan(formData, token).subscribe({
          next:  () => resolve(),
          error: () => reject(),
        });
      });

      this.statusStep = 'done';

    } catch {
      await this.showAlert('Gagal Upload', 'Periksa koneksi internet Anda.');
      this.statusStep = 'idle';
    }

    await loading.dismiss();
    this.isLoading = false;
  }

  resetForm() {
    this.noResi        = '';
    this.capturedImage = undefined;
    this.statusStep    = 'idle';
  }

  async konfirmasiLogout() {
    const alert = await this.alertCtrl.create({
      header: 'Konfirmasi Logout',
      message: 'Apakah Anda yakin ingin keluar dari aplikasi?',
      buttons: [
        {
          text: 'Batal',
          role: 'cancel',
        },
        {
          text: 'Logout',
          role: 'destructive',
          cssClass: 'alert-btn-logout',
          handler: () => this.logout(),
        },
      ],
    });
    await alert.present();
  }

  private async logout() {
    try {
      await this.authService.logout(); // sesuaikan dengan method di AuthService Anda
    } catch (e) {
      console.warn('logout error:', e);
    } finally {
      this.map?.destroy();
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    }
  }

  // ================= UTIL =================
  getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R  = 6371e3;
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;
    const a  = Math.sin(Δφ/2)**2 + Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(r => setTimeout(r, ms));
  }

  async showAlert(header: string, message: string) {
    const a = await this.alertCtrl.create({
      header, message, buttons: ['OK'],
    });
    await a.present();
  }

  async showToast(message: string, color: 'success'|'danger'|'primary' = 'primary') {
    const t = await this.toastCtrl.create({
      message, duration: 2500, position: 'top', color,
    });
    await t.present();
  }
}