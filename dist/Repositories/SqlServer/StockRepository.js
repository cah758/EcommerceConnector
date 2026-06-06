"use strict";
// src/Repositories/SqlServer/StockRepository.ts
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StockRepository = void 0;
const mssql_1 = __importDefault(require("mssql"));
/**
 * Repositorio SQL Server para recalcular stock REAL
 * desde dbo.STOCKS.
 */
class StockRepository {
    pool;
    tableName;
    constructor(pool, tableName = "dbo.STOCKS") {
        this.pool = pool;
        this.tableName = tableName;
    }
    /**
     * Recalcula el stock real:
     * SUM(STOCK) para (CODARTICULO, TALLA, COLOR)
     * filtrando por CODALMACEN permitido.
     */
    async sumStockAllowedWarehouses(key, allowedWarehouses) {
        if (!allowedWarehouses.length) {
            // Seguridad: si no hay almacenes permitidos, stock = 0
            return 0;
        }
        const request = this.pool.request();
        // Parámetros base
        request.input("codArticulo", mssql_1.default.Int, key.productId);
        request.input("talla", mssql_1.default.VarChar(50), key.talla);
        request.input("color", mssql_1.default.VarChar(50), key.color);
        const almacenesParams = this.bindWarehouses(request, allowedWarehouses);
        const query = `
      SELECT
        COALESCE(SUM(STOCK), 0) AS STOCK_TOTAL
      FROM ${this.tableName}
      WHERE CODARTICULO = @codArticulo
        AND TALLA = @talla
        AND COLOR = @color
        AND CODALMACEN IN (${almacenesParams.join(", ")})
        AND STOCK > 0
    `;
        const result = await request.query(query);
        const value = result.recordset?.[0]?.STOCK_TOTAL;
        return Number.isFinite(value) ? Number(value) : 0;
    }
    /**
     * Busca el EAN13/CODBARRAS2 de la línea ERP correspondiente a
     * CODARTICULO + TALLA + COLOR.
     */
    async findBarcodeForStockKey(key) {
        const request = this.pool.request();
        request.input("codArticulo", mssql_1.default.Int, key.productId);
        request.input("talla", mssql_1.default.VarChar(50), key.talla);
        request.input("color", mssql_1.default.VarChar(50), key.color);
        const query = `
      SELECT TOP 1
        NULLIF(LTRIM(RTRIM(CODBARRAS2)), '') AS BARCODE
      FROM dbo.ARTICULOSLIN
      WHERE CODARTICULO = @codArticulo
        AND TALLA = @talla
        AND COLOR = @color
        AND NULLIF(LTRIM(RTRIM(CODBARRAS2)), '') IS NOT NULL
    `;
        const result = await request.query(query);
        const value = result.recordset?.[0]?.BARCODE;
        return value ? String(value).trim() : null;
    }
    /**
     * Recalcula stock usando ARTICULOSLIN.CODBARRAS2 como clave estable
     * contra combination.ean13 de PrestaShop.
     */
    async sumStockByBarcodeAllowedWarehouses(productId, barcode, allowedWarehouses) {
        if (!allowedWarehouses.length)
            return 0;
        const normalizedBarcode = String(barcode ?? "").trim();
        if (!normalizedBarcode)
            return 0;
        const request = this.pool.request();
        request.input("codArticulo", mssql_1.default.Int, productId);
        request.input("barcode", mssql_1.default.VarChar(50), normalizedBarcode);
        const almacenesParams = this.bindWarehouses(request, allowedWarehouses);
        const query = `
      SELECT
        COALESCE(SUM(s.STOCK), 0) AS STOCK_TOTAL
      FROM ${this.tableName} s
      WHERE s.CODARTICULO = @codArticulo
        AND s.CODALMACEN IN (${almacenesParams.join(", ")})
        AND s.STOCK > 0
        AND EXISTS (
            SELECT 1
            FROM dbo.ARTICULOSLIN al
            WHERE al.CODARTICULO = s.CODARTICULO
              AND al.TALLA = s.TALLA
              AND al.COLOR = s.COLOR
              AND NULLIF(LTRIM(RTRIM(al.CODBARRAS2)), '') = @barcode
        )
    `;
        const result = await request.query(query);
        const value = result.recordset?.[0]?.STOCK_TOTAL;
        return Number.isFinite(value) ? Number(value) : 0;
    }
    bindWarehouses(request, allowedWarehouses) {
        const almacenesParams = [];
        allowedWarehouses.forEach((almacen, index) => {
            const paramName = `alm${index}`;
            almacenesParams.push(`@${paramName}`);
            request.input(paramName, mssql_1.default.VarChar(50), almacen);
        });
        return almacenesParams;
    }
}
exports.StockRepository = StockRepository;
//# sourceMappingURL=StockRepository.js.map