"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const mssql_1 = __importDefault(require("mssql"));
const EcommerceConnector_1 = require("../EcommerceConnector");
const PrestashopStockGateway_1 = require("../Ecommerce/Prestashop/Gateway/PrestashopStockGateway");
const StockRepository_1 = require("../Repositories/SqlServer/StockRepository");
const FeatureValueCombinationStockSyncService_1 = require("../Services/Stock/FeatureValueCombinationStockSyncService");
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
async function main() {
    const { SQL_HOST = "192.168.0.19", SQL_PORT = "1433", SQL_DB = "TIENDASDROP_2022", SQL_USER = "tiendas", SQL_PASSWORD = "", SQL_ENCRYPT = "false", SQL_TRUST_CERT = "true", PRESTASHOP_BASE_URL = "", PRESTASHOP_API_KEY = "", PRESTASHOP_SHOP_PASSWORD = "", ALLOWED_WAREHOUSES = "", STOCK_TABLE = "dbo.STOCKS", CONCURRENCY = "3", TALLA_GROUP_NAME = "Talla", COLOR_GROUP_NAME = "Color", } = process.env;
    const productId = readNumberArg("product-id", "PRODUCT_ID");
    const dryRun = readBooleanArg("dry-run", "DRY_RUN");
    const allowedWarehouses = parseCsvList(ALLOWED_WAREHOUSES);
    if (!SQL_PASSWORD)
        throw new Error("Falta SQL_PASSWORD en .env");
    if (!PRESTASHOP_BASE_URL || !PRESTASHOP_API_KEY) {
        throw new Error("Faltan PRESTASHOP_BASE_URL o PRESTASHOP_API_KEY en .env");
    }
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
        const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", PRESTASHOP_BASE_URL, PRESTASHOP_API_KEY, PRESTASHOP_SHOP_PASSWORD);
        const prestashop = ecommerce.getEcommerceApi();
        const gateway = new PrestashopStockGateway_1.PrestashopStockGateway(prestashop.combinations, prestashop.stocks, prestashop.productOptions, prestashop.productValues);
        const stockRepository = new StockRepository_1.StockRepository(pool, STOCK_TABLE);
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