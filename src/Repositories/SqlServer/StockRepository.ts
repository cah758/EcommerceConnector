// src/Repositories/SqlServer/StockRepository.ts

import sql from "mssql";
import { StockKey, SqlStockRepository} from "../../Services/Stock/StocksSyncService";

/**
 * Repositorio SQL Server para recalcular stock REAL
 * desde dbo.STOCKS.
 */
export class StockRepository implements SqlStockRepository {
    constructor(
        private pool: sql.ConnectionPool,
        private tableName = "dbo.STOCKS"
    ) {}

    /**
     * Recalcula el stock real:
     * SUM(STOCK) para (CODARTICULO, TALLA, COLOR)
     * filtrando por CODALMACEN permitido.
     */
    public async sumStockAllowedWarehouses(
        key: StockKey,
        allowedWarehouses: Array<string | number>
    ): Promise<number> {
        if (!allowedWarehouses.length) {
            // Seguridad: si no hay almacenes permitidos, stock = 0
            return 0;
        }

        const request = this.pool.request();

        // Parámetros base
        request.input("codArticulo", sql.Int, key.productId);
        request.input("talla", sql.VarChar(50), key.talla);
        request.input("color", sql.VarChar(50), key.color);

        // Parámetros dinámicos para almacenes
        const almacenesParams: string[] = [];

        allowedWarehouses.forEach((almacen, index) => {
            const paramName = `alm${index}`;
            almacenesParams.push(`@${paramName}`);
            request.input(paramName, sql.VarChar(50), almacen);
        });

        const query = `
      SELECT
        COALESCE(SUM(STOCK), 0) AS STOCK_TOTAL
      FROM ${this.tableName}
      WHERE CODARTICULO = @codArticulo
        AND TALLA = @talla
        AND COLOR = @color
        AND CODALMACEN IN (${almacenesParams.join(", ")
        })
        AND STOCK > 0
    `;

        const result = await request.query(query);

        const value = result.recordset?.[0]?.STOCK_TOTAL;

        return Number.isFinite(value) ? Number(value) : 0;
    }
}
