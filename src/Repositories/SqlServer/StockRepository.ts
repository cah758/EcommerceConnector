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
    public async findBarcodeForStockKey(key: StockKey): Promise<string | null> {
        const request = this.pool.request();

        request.input("codArticulo", sql.Int, key.productId);
        request.input("talla", sql.VarChar(50), key.talla);
        request.input("color", sql.VarChar(50), key.color);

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
    public async sumStockByBarcodeAllowedWarehouses(
        productId: number,
        barcode: string,
        allowedWarehouses: Array<string | number>
    ): Promise<number> {
        if (!allowedWarehouses.length) return 0;

        const normalizedBarcode = String(barcode ?? "").trim();
        if (!normalizedBarcode) return 0;

        const request = this.pool.request();

        request.input("codArticulo", sql.Int, productId);
        request.input("barcode", sql.VarChar(50), normalizedBarcode);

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

    private bindWarehouses(
        request: sql.Request,
        allowedWarehouses: Array<string | number>
    ): string[] {
        const almacenesParams: string[] = [];

        allowedWarehouses.forEach((almacen, index) => {
            const paramName = `alm${index}`;
            almacenesParams.push(`@${paramName}`);
            request.input(paramName, sql.VarChar(50), almacen);
        });

        return almacenesParams;
    }
}
