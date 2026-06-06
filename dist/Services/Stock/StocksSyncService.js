"use strict";
// src/Services/Stock/StockSyncService.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.StockSyncService = void 0;
const normalize = (s) => (s ?? "").trim();
const keyToString = (k) => `${k.productId}__${normalize(k.talla)}__${normalize(k.color)}`;
/**
 * Servicio de sincronización:
 * - recibe "notificaciones" de cambios (eventos Debezium)
 * - hace debounce por clave (productId+talla+color)
 * - recalcula stock desde SQL
 * - resuelve combinación en PrestaShop
 * - actualiza stock en PrestaShop
 *
 * Fase 1:
 * - si la combinación no existe -> log y termina
 * - si no existe stock_available -> log y termina (lo gestiona gateway)
 */
class StockSyncService {
    sqlRepo;
    psGateway;
    allowedWarehouses;
    debounceMs;
    timers = new Map();
    pending = new Set();
    constructor(sqlRepo, psGateway, allowedWarehouses, debounceMs = 400) {
        this.sqlRepo = sqlRepo;
        this.psGateway = psGateway;
        this.allowedWarehouses = allowedWarehouses;
        this.debounceMs = debounceMs;
    }
    /**
     * Llamar a esto desde el consumer Kafka cuando llegue un evento de STOCKS.
     */
    notifyChange(key) {
        const normalized = {
            productId: Number(key.productId),
            talla: normalize(String(key.talla)),
            color: normalize(String(key.color)),
        };
        const k = keyToString(normalized);
        this.pending.add(k);
        const existing = this.timers.get(k);
        if (existing)
            clearTimeout(existing);
        this.timers.set(k, setTimeout(() => {
            this.processKey(normalized).catch((err) => {
                console.error("❌ StockSyncService.processKey error:", {
                    key: normalized,
                    err,
                });
            });
        }, this.debounceMs));
    }
    /**
     * Permite forzar un sync directo (útil para tareas manuales/reconciliación).
     */
    async syncNow(key) {
        const normalized = {
            productId: Number(key.productId),
            talla: normalize(String(key.talla)),
            color: normalize(String(key.color)),
        };
        await this.processKey(normalized);
    }
    // ------------------------------------------------------------
    // Internals
    // ------------------------------------------------------------
    async processKey(key) {
        const k = keyToString(key);
        // Si este processKey viene del debounce, comprobamos "pending".
        // Si viene de syncNow, no necesitamos pending, pero no estorba.
        if (this.pending.has(k))
            this.pending.delete(k);
        // 1) Recalcular stock desde SQL
        const qty = await this.sqlRepo.sumStockAllowedWarehouses(key, this.allowedWarehouses);
        // Normalización defensiva: qty no negativa
        const finalQty = Number.isFinite(qty) ? Math.max(0, Math.trunc(qty)) : 0;
        // 2) Resolver EAN13/CODBARRAS2 desde ARTICULOSLIN para evitar depender
        //    del texto de color/talla de PrestaShop.
        const barcode = await this.sqlRepo.findBarcodeForStockKey(key);
        let combinationId = null;
        if (barcode) {
            combinationId = await this.psGateway.resolveCombinationIdByEan13(key.productId, barcode);
        }
        // Fallback de compatibilidad: si no hay EAN13 o no se encuentra la combinación,
        // usamos la lógica anterior por Talla/Color.
        if (!combinationId) {
            combinationId = await this.psGateway.resolveCombinationId(key.productId, key.talla, key.color);
        }
        // 3) Si no existe combinación (fase 1), log y terminar
        if (!combinationId) {
            console.warn("⚠️ Combinación NO existe en PrestaShop (fase 1: solo log)", {
                productId: key.productId,
                talla: key.talla,
                color: key.color,
                barcode,
                qty: finalQty,
            });
            return;
        }
        // 4) Actualizar stock en PrestaShop (el gateway gestiona si no hay stock_available)
        await this.psGateway.updateCombinationStock(key.productId, combinationId, finalQty);
    }
}
exports.StockSyncService = StockSyncService;
//# sourceMappingURL=StocksSyncService.js.map