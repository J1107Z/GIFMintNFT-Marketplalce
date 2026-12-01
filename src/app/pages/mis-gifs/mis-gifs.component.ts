import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MintQueueService } from '../../core/services/mint-queue.service';
import { GifNft } from '../../models/gif-nft.model';
import { EstadoVenta } from '../../models/venta.model';

export interface GifPropio {
  nft: GifNft;
  unidades: number;
  ordenes: number[];
  ultimaCompra: string;
  estado: EstadoVenta;
}

@Component({
  selector: 'app-mis-gifs',
  imports: [DatePipe, RouterLink],
  templateUrl: './mis-gifs.component.html',
  styleUrl: './mis-gifs.component.scss',
})
export class MisGifsComponent implements OnInit {
  protected mintQueue = inject(MintQueueService);
  private router = inject(Router);

  // Agrupa por GIF todas las compras del usuario (historial ya aislado por user_id)
  readonly gifsPropios = computed<GifPropio[]>(() => {
    const mapa = new Map<string, GifPropio>();

    // El historial llega ordenado de más reciente a más antiguo
    for (const venta of this.mintQueue.historialCompras()) {
      for (const item of venta.items ?? []) {
        if (!item?.nft?.id) continue;
        const existente = mapa.get(item.nft.id);
        if (existente) {
          existente.unidades += item.cantidad ?? 1;
          if (venta.id !== undefined) existente.ordenes.push(venta.id);
        } else {
          mapa.set(item.nft.id, {
            nft: item.nft,
            unidades: item.cantidad ?? 1,
            ordenes: venta.id !== undefined ? [venta.id] : [],
            ultimaCompra: venta.created_at ?? '',
            estado: venta.estado,
          });
        }
      }
    }
    return Array.from(mapa.values());
  });

  readonly totalUnidades = computed(() =>
    this.gifsPropios().reduce((acc, g) => acc + g.unidades, 0)
  );

  readonly valorTotalUsd = computed(() =>
    this.gifsPropios().reduce((acc, g) => acc + g.nft.precio * g.unidades, 0)
  );

  async ngOnInit(): Promise<void> {
    await this.mintQueue.cargarMisCompras();
  }

  verDetalle(nft: GifNft): void {
    this.router.navigate(['/nft', nft.id]);
  }
}
