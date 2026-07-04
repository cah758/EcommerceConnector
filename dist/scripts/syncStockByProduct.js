"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const mssql_1 = __importDefault(require("mssql"));
const StockRepository_1 = require("../Repositories/SqlServer/StockRepository");
const FeatureValueCombinationStockSyncService_1 = require("../Services/Stock/FeatureValueCombinationStockSyncService");
const StocksSyncService_1 = require("../Services/Stock/StocksSyncService");
const ecommerceGatewayFactory_1 = require("./ecommerceGatewayFactory");
function parseCsvList(value) {
    return (value ?? "").split(",").map((x) => x.trim()).filter(Boolean);
}
function readArg(name) {
    const prefix = `--${name}=`;
    const found = process.argv.find((arg) => arg.startsWith(prefix));
    return found ? found.slice(prefix.length) : undefined;
}
function readNumberArg(argName, envName, fallback) {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;
    const value = Number(raw);
    if (!Number.isFinite(value))
        throw new Error(`Falta o no es numérico: --${argName} o ${envName}`);
    return value;
}
function readBooleanArg(argName, envName, fallback = "false") {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;
    return ["1", "true", "yes", "si", "sí"].includes(String(raw).toLowerCase());
}
async function findProductStockKeys(pool, productId) {
    const result = await pool.request()
        .input("productId", mssql_1.default.Int, productId)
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
        .map((row) => ({
        productId: Number(row.productId),
        talla: String(row.talla ?? "").trim(),
        color: String(row.color ?? "").trim(),
    }))
        .filter((key) => Number.isFinite(key.productId) && key.talla && key.color);
}
async function main() {
    const { SQL_HOST = "192.168.0.19", SQL_PORT = "1433", SQL_DB = "TIENDASDROP_2022", SQL_USER = "tiendas", SQL_PASSWORD = "", SQL_ENCRYPT = "false", SQL_TRUST_CERT = "true", ALLOWED_WAREHOUSES = "", STOCK_TABLE = "dbo.STOCKS", CONCURRENCY = "3", TALLA_GROUP_NAME = "Talla", COLOR_GROUP_NAME = "Color", } = process.env;
    const productId = readNumberArg("product-id", "PRODUCT_ID");
    const dryRun = readBooleanArg("dry-run", "DRY_RUN");
    const allowedWarehouses = parseCsvList(ALLOWED_WAREHOUSES);
    if (!SQL_PASSWORD)
        throw new Error("Falta SQL_PASSWORD en .env");
    if (!allowedWarehouses.length)
        throw new Error("ALLOWED_WAREHOUSES está vacío");
    const pool = await mssql_1.default.connect({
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
        const { platform, gateway, ecommerceApi } = (0, ecommerceGatewayFactory_1.createConfiguredEcommerceGateway)();
        const stockRepository = new StockRepository_1.StockRepository(pool, STOCK_TABLE);
        console.log("✅ Ecommerce destino configurado:", gateway.platformName);
        if (platform === "shopify") {
            const keys = await findProductStockKeys(pool, productId);
            const syncService = new StocksSyncService_1.StockSyncService(stockRepository, gateway, allowedWarehouses, 0);
            console.log("🚀 Sync Shopify por producto iniciado", {
                productId,
                keys: keys.length,
                concurrency: Number(CONCURRENCY) || 3,
                dryRun,
            });
            let updated = 0;
            let errors = 0;
            const { runWithConcurrency } = await Promise.resolve().then(() => __importStar(require("../Utils/concurrency")));
            await runWithConcurrency(keys, Math.max(1, Number(CONCURRENCY) || 3), async (key) => {
                try {
                    if (dryRun) {
                        const barcode = await stockRepository.findBarcodeForStockKey(key);
                        const qty = await stockRepository.sumStockAllowedWarehouses(key, allowedWarehouses);
                        console.log("🧪 DRY-RUN Shopify", { ...key, barcode, quantity: qty });
                    }
                    else {
                        await syncService.syncNow(key);
                    }
                    updated++;
                }
                catch (error) {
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
        const prestashop = ecommerceApi;
        const syncService = new FeatureValueCombinationStockSyncService_1.FeatureValueCombinationStockSyncService(prestashop.products, prestashop.combinations, prestashop.productOptions, prestashop.productValues, stockRepository, gateway, allowedWarehouses);
        await syncService.syncByProductId({
            productId,
            concurrency: Number(CONCURRENCY) || 3,
            tallaGroupName: TALLA_GROUP_NAME,
            colorGroupName: COLOR_GROUP_NAME,
            dryRun,
        });
    }
    finally {
        await pool.close();
    }
}
main().catch((error) => {
    console.error("❌ syncStockByProduct fatal:", error);
    process.exit(1);
});
//# sourceMappingURL=syncStockByProduct.js.map