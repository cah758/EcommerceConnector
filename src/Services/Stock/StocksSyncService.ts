// src/Services/Stock/StockSyncService.ts

import type { EcommerceStockGateway } from "../../Ecommerce/Base/StockGateway";

/**
 * Clave lógica de una "unidad de sincronización":
 * un producto + su combinación definida por (talla, color)
 */
export type StockKey = {
    productId: number; // CODARTICULO == id_product
    talla: string;
    color: string;
};

export interface SqlStockRepository {
    /**
     * Recalcula el stock REAL desde SQL Server:
     * SUM(STOCK) filtrando por almacenes permitidos.
     */
    sumStockAllowedWarehouses(
        key: StockKey,
        allowedWarehouses: Array<string | number>
    ): Promise<number>;

    /**
     * Resuelve el código de barras/EAN13 estable de la línea ERP.
     * Evita depender del texto de COLOR/TALLA en PrestaShop.
     */
    findBarcodeForStockKey(key: StockKey): Promise<string | null>;

    /**
     * Recalcula stock usando el EAN13/CODBARRAS2 como puente entre
     * combinaciones PrestaShop y líneas ERP.
     */
    sumStockByBarcodeAllowedWarehouses(
        productId: number,
        barcode: string,
        allowedWarehouses: Array<string | number>
    ): Promise<number>;
}

const normalize = (s: string) => (s ?? "").trim();

const keyToString = (k: StockKey) =>
    `${k.productId}__${normalize(k.talla)}__${normalize(k.color)}`;

/**
 * Servicio de sincronización:
 * - recibe "notificaciones" de cambios (eventos Debezium)
 * - hace debounce por clave (productId+talla+color)
 * - recalcula stock desde SQL
 * - resuelve variante/combinación en el ecommerce usando CODBARRAS2
 * - actualiza stock en el ecommerce
 *
 * Fase 1:
 * - si la combinación no existe -> log y termina
 * - si no existe stock_available -> log y termina (lo gestiona gateway)
 */
export class StockSyncService {
    private timers = new Map<string, NodeJS.Timeout>();
    private pending = new Set<string>();

    constructor(
        private sqlRepo: SqlStockRepository,
        private ecommerceGateway: EcommerceStockGateway,
        private allowedWarehouses: Array<string | number>,
        private debounceMs = 400
    ) {}

    /**
     * Llamar a esto desde el consumer Kafka cuando llegue un evento de STOCKS.
     */
    public notifyChange(key: StockKey) {
        const normalized: StockKey = {
            productId: Number(key.productId),
            talla: normalize(String(key.talla)),
            color: normalize(String(key.color)),
        };

        const k = keyToString(normalized);

        this.pending.add(k);

        const existing = this.timers.get(k);
        if (existing) clearTimeout(existing);

        this.timers.set(
            k,
            setTimeout(() => {
                this.processKey(normalized).catch((err) => {
                    console.error("❌ StockSyncService.processKey error:", {
                        key: normalized,
                        err,
                    });
                });
            }, this.debounceMs)
        );
    }

    /**
     * Permite forzar un sync directo (útil para tareas manuales/reconciliación).
     */
    public async syncNow(key: StockKey): Promise<void> {
        const normalized: StockKey = {
            productId: Number(key.productId),
            talla: normalize(String(key.talla)),
            color: normalize(String(key.color)),
        };
        await this.processKey(normalized);
    }

    // ------------------------------------------------------------
    // Internals
    // ------------------------------------------------------------

    private async processKey(key: StockKey) {
        const k = keyToString(key);
        // Si este processKey viene del debounce, comprobamos "pending".
        // Si viene de syncNow, no necesitamos pending, pero no estorba.
        if (this.pending.has(k)) this.pending.delete(k);

        // 1) Recalcular stock desde SQL
        const qty = await this.sqlRepo.sumStockAllowedWarehouses(
            key,
            this.allowedWarehouses
        );

        // Normalización defensiva: qty no negativa
        const finalQty = Number.isFinite(qty) ? Math.max(0, Math.trunc(qty)) : 0;

        // 2) Resolver EAN13/CODBARRAS2 desde ARTICULOSLIN.
        //    PrestaShop lo usa contra combination.ean13; Shopify contra variant.barcode.
        const barcode = await this.sqlRepo.findBarcodeForStockKey(key);

        // 3) Actualizar stock en el ecommerce seleccionado.
        const updated = await this.ecommerceGateway.syncStockByBarcode({
            productId: key.productId,
            talla: key.talla,
            color: key.color,
            barcode,
            quantity: finalQty,
        });

        if (!updated) {
            console.warn("⚠️ Stock no sincronizado en ecommerce", {
                platform: this.ecommerceGateway.platformName,
                productId: key.productId,
                talla: key.talla,
                color: key.color,
                barcode,
                qty: finalQty,
            });
        }
    }
}
