import "dotenv/config";
import sql from "mssql";
import { StockRepository } from "../Repositories/SqlServer/StockRepository";
import { FeatureValueCombinationStockSyncService } from "../Services/Stock/FeatureValueCombinationStockSyncService";
import { StockSyncService, type StockKey } from "../Services/Stock/StocksSyncService";
import { createConfiguredEcommerceGateway } from "./ecommerceGatewayFactory";

function parseCsvList(value: string | undefined): string[] {
    return (value ?? "").split(",").map((x) => x.trim()).filter(Boolean);
}

function readArg(name: string): string | undefined {
    const prefix = `--${name}=`;
    const found = process.argv.find((arg) => arg.startsWith(prefix));
    return found ? found.slice(prefix.length) : undefined;
}

function readNumberArg(argName: string, envName: string, fallback?: string): number {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new Error(`Falta o no es numérico: --${argName} o ${envName}`);
    return value;
}

function readBooleanArg(argName: string, envName: string, fallback = "false"): boolean {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;
    return ["1", "true", "yes", "si", "sí"].includes(String(raw).toLowerCase());
}

async function findProductStockKeys(pool: sql.ConnectionPool, productId: number): Promise<StockKey[]> {
    const result = await pool.request()
        .input("productId", sql.Int, productId)
        .query(`
            SELECT DISTINCT
                CODARTICULO AS productId,
                LTRIM(RTRIM(TALLA)) AS talla,
                LTRIM(RTRIM(COLOR)) AS color
            FROM dbo.ARTICULOSLIN
            WHERE CODARTICULO = @productId
              AND NULLIF(LTRIM(RTRIM(CODBARRAS2)), '') IS NOT NULL
        `);

    return (result.recordset ?? [])
        .map((row: any) => ({
            productId: Number(row.productId),
            talla: String(row.talla ?? "").trim(),
            color: String(row.color ?? "").trim(),
        }))
        .filter((key) => Number.isFinite(key.productId) && key.talla && key.color);
}

async function main() {
    const {
        SQL_HOST = "192.168.0.19",
        SQL_PORT = "1433",
        SQL_DB = "TIENDASDROP_2022",
        SQL_USER = "tiendas",
        SQL_PASSWORD = "",
        SQL_ENCRYPT = "false",
        SQL_TRUST_CERT = "true",

        ALLOWED_WAREHOUSES = "",
        STOCK_TABLE = "dbo.STOCKS",

        CONCURRENCY = "3",
        TALLA_GROUP_NAME = "Talla",
        COLOR_GROUP_NAME = "Color",
    } = process.env;

    const productId = readNumberArg("product-id", "PRODUCT_ID");
    const dryRun = readBooleanArg("dry-run", "DRY_RUN");
    const allowedWarehouses = parseCsvList(ALLOWED_WAREHOUSES);

    if (!SQL_PASSWORD) throw new Error("Falta SQL_PASSWORD en .env");
    if (!allowedWarehouses.length) throw new Error("ALLOWED_WAREHOUSES está vacío");

    const pool = await sql.connect({
        server: SQL_HOST,
        port: Number(SQL_PORT),
        user: SQL_USER,
        password: SQL_PASSWORD,
        database: SQL_DB,
        options: {
            encrypt: String(SQL_ENCRYPT).toLowerCase() === "true",
            trustServerCertificate: String(SQL_TRUST_CERT).toLowerCase() === "true",
        },
    });

    try {
        console.log("✅ Conectado a SQL Server");

        const { platform, gateway, ecommerceApi } = createConfiguredEcommerceGateway();
        const stockRepository = new StockRepository(pool, STOCK_TABLE);

        console.log("✅ Ecommerce destino configurado:", gateway.platformName);

        if (platform === "shopify") {
            const keys = await findProductStockKeys(pool, productId);
            const syncService = new StockSyncService(stockRepository, gateway, allowedWarehouses, 0);

            console.log("🚀 Sync Shopify por producto iniciado", {
                productId,
                keys: keys.length,
                concurrency: Number(CONCURRENCY) || 3,
                dryRun,
            });

            let updated = 0;
            let errors = 0;

            const { runWithConcurrency } = await import("../Utils/concurrency");
            await runWithConcurrency(keys, Math.max(1, Number(CONCURRENCY) || 3), async (key) => {
                try {
                    if (dryRun) {
                        const barcode = await stockRepository.findBarcodeForStockKey(key);
                        const qty = await stockRepository.sumStockAllowedWarehouses(key, allowedWarehouses);
                        console.log("🧪 DRY-RUN Shopify", { ...key, barcode, quantity: qty });
                    } else {
                        await syncService.syncNow(key);
                    }
                    updated++;
                } catch (error) {
                    errors++;
                    console.error("❌ Error sincronizando línea Shopify", { key, error });
                }
            });

            console.log("🏁 Sync Shopify por producto finalizado", {
                productId,
                processed: keys.length,
                updated,
                errors,
            });
            return;
        }

        const prestashop: any = ecommerceApi;
        const syncService = new FeatureValueCombinationStockSyncService(
            prestashop.products,
            prestashop.combinations,
            prestashop.productOptions,
            prestashop.productValues,
            stockRepository,
            gateway,
            allowedWarehouses
        );

        await syncService.syncByProductId({
            productId,
            concurrency: Number(CONCURRENCY) || 3,
            tallaGroupName: TALLA_GROUP_NAME,
            colorGroupName: COLOR_GROUP_NAME,
            dryRun,
        });
    } finally {
        await pool.close();
    }
}

main().catch((error) => {
    console.error("❌ syncStockByProduct fatal:", error);
    process.exit(1);
});
