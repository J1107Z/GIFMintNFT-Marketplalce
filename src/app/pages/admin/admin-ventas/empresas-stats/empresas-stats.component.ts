import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, effect, input, signal, viewChild } from '@angular/core';
import { arc, pie, scaleBand, scaleLinear, select } from 'd3';
import { VentaRegistro } from '../../../../models/venta.model';

export type MetricaEmpresa = 'ingresos' | 'unidades';

export interface EmpresaStat {
  empresa: string;
  unidades: number;
  ingresos: number;
  gifsUnicos: number;
  ordenes: number;
}

const PALETA = [
  '#2563eb',
  '#0d9488',
  '#6d28d9',
  '#b45309',
  '#dc2626',
  '#0891b2',
  '#64748b',
];

@Component({
  selector: 'app-empresas-stats',
  imports: [CurrencyPipe],
  templateUrl: './empresas-stats.component.html',
  styleUrl: './empresas-stats.component.scss',
})
export class EmpresasStatsComponent {
  // Ventas del panel admin (cada venta trae sus ítems con el GIF-NFT y su creador/empresa)
  readonly ventas = input.required<VentaRegistro[]>();

  readonly metrica = signal<MetricaEmpresa>('ingresos');

  private readonly barRef = viewChild<ElementRef<SVGSVGElement>>('barChart');
  private readonly donutRef = viewChild<ElementRef<SVGSVGElement>>('donutChart');

  readonly empresas = computed<EmpresaStat[]>(() => {
    const mapa = new Map<string, EmpresaStat & { _gifs: Set<string>; _ordenes: Set<number> }>();

    for (const venta of this.ventas()) {
      for (const item of venta.items ?? []) {
        const nft = item?.nft;
        if (!nft) continue;
        const nombre = (nft.creador || 'GIFMint Studio').trim();
        const cantidad = Number(item.cantidad ?? 1);

        let reg = mapa.get(nombre);
        if (!reg) {
          reg = {
            empresa: nombre,
            unidades: 0,
            ingresos: 0,
            gifsUnicos: 0,
            ordenes: 0,
            _gifs: new Set<string>(),
            _ordenes: new Set<number>(),
          };
          mapa.set(nombre, reg);
        }
        reg.unidades += cantidad;
        reg.ingresos += Number(nft.precio ?? 0) * cantidad;
        reg._gifs.add(nft.id);
        if (venta.id !== undefined) reg._ordenes.add(venta.id);
      }
    }

    return Array.from(mapa.values())
      .map(({ _gifs, _ordenes, ...r }) => ({
        ...r,
        gifsUnicos: _gifs.size,
        ordenes: _ordenes.size,
      }))
      .sort((a, b) => b.ingresos - a.ingresos || b.unidades - a.unidades);
  });

  readonly ranking = computed(() => this.empresas().slice(0, 10));

  // Datos de las gráficas según la métrica elegida
  private readonly serie = computed(() => {
    const m = this.metrica();
    return this.empresas()
      .map((e) => ({ nombre: e.empresa, valor: m === 'ingresos' ? e.ingresos : e.unidades }))
      .sort((a, b) => b.valor - a.valor);
  });

  readonly topBarras = computed(() => this.serie().slice(0, 8));

  // Dona: top 5 + "Otras"
  readonly donaDatos = computed(() => {
    const s = this.serie();
    const top = s.slice(0, 5);
    const resto = s.slice(5).reduce((acc, x) => acc + x.valor, 0);
    const datos = resto > 0 ? [...top, { nombre: 'Otras', valor: resto }] : top;
    const total = datos.reduce((acc, d) => acc + d.valor, 0);
    return datos.map((d, i) => ({
      ...d,
      color: PALETA[i % PALETA.length],
      porcentaje: total > 0 ? (d.valor / total) * 100 : 0,
    }));
  });

  constructor() {
    effect(() => {
      const el = this.barRef()?.nativeElement;
      if (el) this.dibujarBarras(el, this.topBarras(), this.metrica());
    });
    effect(() => {
      const el = this.donutRef()?.nativeElement;
      if (el) this.dibujarDona(el, this.donaDatos(), this.metrica());
    });
  }

  private formato(valor: number, metrica: MetricaEmpresa): string {
    return metrica === 'ingresos' ? `$${Math.round(valor).toLocaleString('en-US')}` : `${valor}`;
  }

  private dibujarBarras(
    svgEl: SVGSVGElement,
    datos: { nombre: string; valor: number }[],
    metrica: MetricaEmpresa
  ): void {
    const svg = select(svgEl);
    svg.selectAll('*').remove();
    if (datos.length === 0) return;

    const fila = 34;
    const margen = { top: 8, right: 64, bottom: 8, left: 130 };
    const ancho = 560;
    const alto = margen.top + margen.bottom + fila * datos.length;
    svg.attr('viewBox', `0 0 ${ancho} ${alto}`);

    const x = scaleLinear()
      .domain([0, Math.max(...datos.map((d) => d.valor)) || 1])
      .range([margen.left, ancho - margen.right]);
    const y = scaleBand<string>()
      .domain(datos.map((d) => d.nombre))
      .range([margen.top, alto - margen.bottom])
      .padding(0.28);

    const g = svg.append('g');
    const color = metrica === 'ingresos' ? '#2563eb' : '#0d9488';

    g.selectAll('rect')
      .data(datos)
      .join('rect')
      .attr('x', margen.left)
      .attr('y', (d) => y(d.nombre) ?? 0)
      .attr('height', y.bandwidth())
      .attr('width', (d) => Math.max(2, x(d.valor) - margen.left))
      .attr('rx', 5)
      .attr('fill', color)
      .append('title')
      .text((d) => `${d.nombre}: ${this.formato(d.valor, metrica)}`);

    g.selectAll('text.etiqueta')
      .data(datos)
      .join('text')
      .attr('class', 'etiqueta')
      .attr('x', margen.left - 8)
      .attr('y', (d) => (y(d.nombre) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('font-size', 12)
      .attr('fill', '#0f172a')
      .text((d) => (d.nombre.length > 18 ? d.nombre.slice(0, 17) + '…' : d.nombre));

    g.selectAll('text.valor')
      .data(datos)
      .join('text')
      .attr('class', 'valor')
      .attr('x', (d) => x(d.valor) + 6)
      .attr('y', (d) => (y(d.nombre) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('font-size', 12)
      .attr('font-weight', 700)
      .attr('fill', '#475569')
      .text((d) => this.formato(d.valor, metrica));
  }

  private dibujarDona(
    svgEl: SVGSVGElement,
    datos: { nombre: string; valor: number; color: string }[],
    metrica: MetricaEmpresa
  ): void {
    const svg = select(svgEl);
    svg.selectAll('*').remove();
    if (datos.length === 0) return;

    const tam = 220;
    const radio = tam / 2;
    svg.attr('viewBox', `0 0 ${tam} ${tam}`);

    const g = svg.append('g').attr('transform', `translate(${radio},${radio})`);
    const generadorArco = arc<{ startAngle: number; endAngle: number }>()
      .innerRadius(radio * 0.6)
      .outerRadius(radio - 4)
      .padAngle(0.02)
      .cornerRadius(4);
    const trozos = pie<{ nombre: string; valor: number; color: string }>()
      .sort(null)
      .value((d) => d.valor)(datos);

    g.selectAll('path')
      .data(trozos)
      .join('path')
      .attr('d', (d) => generadorArco(d) ?? '')
      .attr('fill', (d) => d.data.color)
      .append('title')
      .text((d) => `${d.data.nombre}: ${this.formato(d.data.valor, metrica)}`);

    const total = datos.reduce((acc, d) => acc + d.valor, 0);
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.1em')
      .attr('font-size', 20)
      .attr('font-weight', 800)
      .attr('fill', '#0f172a')
      .text(this.formato(total, metrica));
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.4em')
      .attr('font-size', 11)
      .attr('fill', '#64748b')
      .text(metrica === 'ingresos' ? 'USD vendidos' : 'unidades');
  }

  cambiarMetrica(m: MetricaEmpresa): void {
    this.metrica.set(m);
  }
}
