import { Component, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, inject, signal } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { SidebarStateService } from '../../../core/services/sidebar-state.service';
import { MintQueueService } from '../../../core/services/mint-queue.service';
import { NaryTreeNode } from '../../../data-structures/nary-tree-node';
import { MenuItem } from '../../../models/menu-item.model';

@Component({
  selector: 'app-sidebar-item',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar-item.component.html',
  styleUrl: './sidebar-item.component.scss',
})
export class SidebarItemComponent implements OnInit, OnDestroy {
  protected auth = inject(AuthService);
  protected cart = inject(CartService);
  protected mintQueue = inject(MintQueueService);
  private estado = inject(SidebarStateService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  // Espejo reactivo de node.expanded (el árbol no es reactivo por sí mismo)
  readonly abierto = signal<boolean>(true);
  private abiertoPorHover = false;
  private cierreTimer?: ReturnType<typeof setTimeout>;

  @Input({ required: true }) node!: NaryTreeNode<MenuItem>;
  @Input() depth: number = 0;
  @Output() itemSelected = new EventEmitter<MenuItem>();

  readonly exactRouteOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'exact',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };

  readonly pathOnlyOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };

  esVisible(item: MenuItem): boolean {
    if (item.scope === 'admin') {
      return this.auth.esAdmin();
    }
    if (item.scope === 'auth') {
      return this.auth.estaLogueado();
    }
    return true;
  }

  obtenerBadge(badgeKey?: 'cart' | 'favorites' | 'queue'): number {
    switch (badgeKey) {
      case 'cart':
        return this.cart.totalCantidad();
      case 'favorites':
        return this.cart.totalFavoritos();
      case 'queue':
        return this.mintQueue.ordenesEnCola().length;
      default:
        return 0;
    }
  }

  ngOnInit(): void {
    this.abierto.set(this.node.expanded);
  }

  ngOnDestroy(): void {
    clearTimeout(this.cierreTimer);
  }

  private enRiel(): boolean {
    return !!this.host.nativeElement.closest('.sidebar-shell.collapsed');
  }

  private hayHover(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches;
  }

  private fijarAbierto(valor: boolean): void {
    this.node.expanded = valor;
    this.abierto.set(valor);
  }

  onToggleGroup(): void {
    clearTimeout(this.cierreTimer);
    // En el riel retraído, tocar una categoría expande primero el sidebar
    if (this.enRiel()) {
      this.estado.fijar(false);
      this.fijarAbierto(true);
      return;
    }
    // Un clic "fija" el estado: si estaba abierto por hover, queda abierto
    if (this.abiertoPorHover && this.abierto()) {
      this.abiertoPorHover = false;
      return;
    }
    this.abiertoPorHover = false;
    this.fijarAbierto(!this.abierto());
  }

  // Expande al pasar el mouse (solo con puntero real y sidebar expandido)
  onGroupEnter(): void {
    clearTimeout(this.cierreTimer);
    if (!this.hayHover() || this.enRiel() || this.abierto()) return;
    this.abiertoPorHover = true;
    this.fijarAbierto(true);
  }

  // Si se abrió solo por hover, se retrae al salir el mouse
  onGroupLeave(): void {
    if (!this.abiertoPorHover) return;
    clearTimeout(this.cierreTimer);
    this.cierreTimer = setTimeout(() => {
      if (this.abiertoPorHover) {
        this.abiertoPorHover = false;
        this.fijarAbierto(false);
      }
    }, 280);
  }

  onClickLink(item: MenuItem): void {
    this.itemSelected.emit(item);
  }
}
