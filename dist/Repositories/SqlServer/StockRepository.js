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
        // Parámetros dinámicos para almacenes
        const almacenesParams = [];
        allowedWarehouses.forEach((almacen, index) => {
            const paramName = `alm${index}`;
            almacenesParams.push(`@${paramName}`);
            request.input(paramName, mssql_1.default.VarChar(50), almacen);
        });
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
}
exports.StockRepository = StockRepository;
//# sourceMappingURL=StockRepository.js.map