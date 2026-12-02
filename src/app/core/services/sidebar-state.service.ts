import { Injectable, signal } from '@angular/core';

const CLAVE = 'gifmint.sidebar.colapsado';

@Injectable({ providedIn: 'root' })
export class SidebarStateService {
  readonly colapsado = signal<boolean>(this.leer());

  constructor() {
    // Automático: en pantallas medianas (992–1279px) se retrae solo, salvo que el
    // usuario ya haya elegido (botón de fijar). En pantallas grandes queda expandido.
    if (!this.hayPreferencia() && typeof window !== 'undefined' && window.matchMedia) {
      window
        .matchMedia('(min-width: 992px) and (max-width: 1279.98px)')
        .addEventListener('change', (e) => {
          if (!this.hayPreferencia()) this.colapsado.set(e.matches);
        });
    }
  }

  alternar(): void {
    this.fijar(!this.colapsado());
  }

  fijar(valor: boolean): void {
    this.colapsado.set(valor);
    try {
      localStorage.setItem(CLAVE, valor ? '1' : '0');
    } catch {
      /* almacenamiento no disponible: se ignora */
    }
  }

  private hayPreferencia(): boolean {
    try {
      return localStorage.getItem(CLAVE) !== null;
    } catch {
      return false;
    }
  }

  private leer(): boolean {
    try {
      const guardado = localStorage.getItem(CLAVE);
      if (guardado !== null) return guardado === '1';
    } catch {
      /* sin almacenamiento: se usa el valor automático */
    }
    return (
      typeof window !== 'undefined' &&
      !!window.matchMedia &&
      window.matchMedia('(min-width: 992px) and (max-width: 1279.98px)').matches
    );
  }
}
