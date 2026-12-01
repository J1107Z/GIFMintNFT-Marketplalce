import { DatePipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, HostListener, Input, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { MintQueueService } from '../../core/services/mint-queue.service';
import { GifNft } from '../../models/gif-nft.model';

export type TopbarPanelTipo = 'cart' | 'favorites' | 'orders';

@Component({
  selector: 'app-topbar-panel',
  imports: [RouterLink, DatePipe],
  templateUrl: './topbar-panel.component.html',
  styleUrl: './topbar-panel.component.scss',
})
export class TopbarPanelComponent {
  protected auth = inject(AuthService);
  protected cart = inject(CartService);
  protected mintQueue = inject(MintQueueService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) tipo!: TopbarPanelTipo;

  readonly abierto = signal<boolean>(false);

  private abiertoEn = 0;
  private cierreTimer?: ReturnType<typeof setTimeout>;

  readonly contador = computed(() => {
    switch (this.tipo) {
      case 'cart':
        return this.cart.totalCantidad();
      case 'favorites':
        return this.cart.totalFavoritos();
      default:
        return this.mintQueue.ordenesEnCola().length;
    }
  });

  readonly ultimasCompras = computed(() => this.mintQueue.historialCompras().slice(0, 4));

  constructor() {
    // Cierra el panel al navegar a cualquier ruta
    this.router.events
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((e) => {
        if (e instanceof NavigationStart) this.cerrar();
      });
  }

  get titulo(): string {
    switch (this.tipo) {
      case 'cart':
        return 'Carrito de compras';
      case 'favorites':
        return 'Favoritos';
      default:
        return 'Mis compras';
    }
  }

  get icono(): string {
    switch (this.tipo) {
      case 'cart':
        return 'bi-cart3';
      case 'favorites':
        return 'bi-heart';
      default:
        return 'bi-receipt';
    }
  }

  // Hover (solo dispositivos con puntero real)
  onMouseEnter(): void {
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    clearTimeout(this.cierreTimer);
    this.abrir();
  }

  onMouseLeave(): void {
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    this.cierreTimer = setTimeout(() => this.cerrar(), 180);
  }

  // Click / tap: alterna el panel (el click que sigue a un hover recién abierto no lo cierra)
  alternar(): void {
    if (this.abierto() && Date.now() - this.abiertoEn > 350) {
      this.cerrar();
    } else if (!this.abierto()) {
      this.abrir();
    }
  }

  private abrir(): void {
    if (!this.abierto()) {
      this.abiertoEn = Date.now();
      this.abierto.set(true);
      if (this.tipo === 'orders' && this.auth.estaLogueado()) {
        void this.mintQueue.cargarMisCompras();
      }
    }
  }

  cerrar(): void {
    clearTimeout(this.cierreTimer);
    this.abierto.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.abierto() && !this.host.nativeElement.contains(event.target as Node)) {
      this.cerrar();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cerrar();
  }

  cambiarCantidad(nftId: string, delta: number): void {
    this.cart.cambiarCantidad(nftId, delta);
  }

  quitarDelCarrito(nftId: string): void {
    this.cart.eliminar(nftId);
  }

  pasarAlCarrito(nft: GifNft): void {
    this.cart.agregar(nft);
  }

  quitarFavorito(nft: GifNft): void {
    this.cart.alternarFavorito(nft);
  }
}
