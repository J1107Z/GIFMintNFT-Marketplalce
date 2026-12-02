import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { SidebarStateService } from '../../core/services/sidebar-state.service';
import { MenuTreeService } from '../../core/services/menu-tree.service';
import { NaryTreeNode } from '../../data-structures/nary-tree-node';
import { MenuItem } from '../../models/menu-item.model';
import { SidebarItemComponent } from './sidebar-item/sidebar-item.component';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, SidebarItemComponent],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent implements OnInit {
  private menuTreeService = inject(MenuTreeService);
  protected auth = inject(AuthService);
  protected estado = inject(SidebarStateService);

  // El drawer móvil siempre se muestra expandido
  readonly forzarExpandido = signal<boolean>(false);
  @Input() set expandido(v: boolean) {
    this.forzarExpandido.set(v);
  }

  readonly colapsado = computed(() => this.estado.colapsado() && !this.forzarExpandido());

  // Vista previa automática: el riel se despliega al pasar el mouse (sin mover el contenido)
  readonly vistaPrevia = signal<boolean>(false);
  readonly riel = computed(() => this.colapsado() && !this.vistaPrevia());
  private cierreTimer?: ReturnType<typeof setTimeout>;

  private hayHover(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches;
  }

  abrirVistaPrevia(): void {
    clearTimeout(this.cierreTimer);
    if (this.colapsado() && this.hayHover()) this.vistaPrevia.set(true);
  }

  cerrarVistaPrevia(): void {
    clearTimeout(this.cierreTimer);
    this.cierreTimer = setTimeout(() => this.vistaPrevia.set(false), 200);
  }

  cerrarVistaPreviaYa(): void {
    clearTimeout(this.cierreTimer);
    this.vistaPrevia.set(false);
  }

  @Output() navigateClose = new EventEmitter<void>();

  readonly menuNodes = signal<NaryTreeNode<MenuItem>[]>([]);

  ngOnInit(): void {
    const root = this.menuTreeService.menuTree.root;
    if (root) {
      this.menuNodes.set(root.children);
    }
  }

  onItemSelected(selected: MenuItem): void {
    this.menuTreeService.menuTree.dfs((node) => {
      node.value.isActive =
        node.value.link === selected.link &&
        node.value.queryParams?.['cat'] === selected.queryParams?.['cat'];
    });
    this.navigateClose.emit();
  }

  inicialUsuario(): string {
    return this.auth.nombreVisible().charAt(0).toUpperCase() || 'G';
  }
}
