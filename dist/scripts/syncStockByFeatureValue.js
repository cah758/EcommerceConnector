"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const mssql_1 = __importDefault(require("mssql"));
const EcommerceConnector_1 = require("../EcommerceConnector");
const StockRepository_1 = require("../Repositories/SqlServer/StockRepository");
const FeatureValueCombinationStockSyncService_1 = require("../Services/Stock/FeatureValueCombinationStockSyncService");
const StructuredConfig_1 = require("../Config/StructuredConfig");
const ecommerceGatewayFactory_1 = require("./ecommerceGatewayFactory");
function readArg(name) {
    const prefix = `--${name}=`;
    const found = process.argv.find((arg) => arg.startsWith(prefix));
    return found ? found.slice(prefix.length) : undefined;
}
function readOptionalNumberArg(argName, envName) {
    const raw = readArg(argName) ?? process.env[envName];
    if (raw === undefined || raw === "") {
        return undefined;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
        throw new Error(`No es numérico: --${argName} o ${envName}`);
    }
    return value;
}
function readNumberArg(argName, envName, fallback) {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;
    const value = Number(raw);
    if (!Number.isFinite(value)) {
        throw new Error(`Falta o no es numérico: --${argName} o ${envName}`);
    }
    return value;
}
function readBooleanArg(argName, envName, fallback = "false") {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;
    return ["1", "true", "yes", "si", "sí"].includes(String(raw).toLowerCase());
}
async function main() {
    const { STOCK_TABLE = "dbo.STOCKS", PAGE_SIZE = "250", CONCURRENCY = "3", FROM_OFFSET = "0", MAX_PAGES = "0", TALLA_GROUP_NAME = "Talla", COLOR_GROUP_NAME = "Color", } = process.env;
    const featureId = readNumberArg("feature-id", "FEATURE_ID");
    const featureValueId = readNumberArg("feature-value-id", "FEATURE_VALUE_ID");
    const manufacturerId = readOptionalNumberArg("manufacturer-id", "MANUFACTURER_ID");
    const dryRun = readBooleanArg("dry-run", "DRY_RUN");
    const allowedWarehouses = (0, StructuredConfig_1.getAllowedWarehouseCodes)();
    const prestashopCredentials = (0, StructuredConfig_1.getPrestashopCredentials)();
    if (!allowedWarehouses.length) {
        throw new Error("No hay almacenes activos en config.warehouses ni ALLOWED_WAREHOUSES");
    }
    console.log("🧾 Parámetros recibidos", {
        featureId,
        featureValueId,
        manufacturerId,
        dryRun,
        pageSize: Number(PAGE_SIZE) || 250,
        concurrency: Number(CONCURRENCY) || 3,
        fromOffset: Number(FROM_OFFSET) || 0,
        maxPages: Number(MAX_PAGES) || 0,
    });
    const pool = await mssql_1.default.connect((0, StructuredConfig_1.getSqlServerConfig)());
    try {
        console.log("✅ Conectado a SQL Server");
        const { platform, gateway, ecommerceApi } = (0, ecommerceGatewayFactory_1.createConfiguredEcommerceGateway)();
        // Este script filtra productos usando features de PrestaShop. Si el destino
        // es Shopify, PrestaShop se usa solo como catálogo/filtro y el stock se
        // escribe en Shopify por SKU/EAN13.
        const prestashop = platform === "prestashop"
            ? ecommerceApi
            : new EcommerceConnector_1.EcommerceConnector("prestashop", prestashopCredentials.baseUrl, prestashopCredentials.apiKey, prestashopCredentials.shopPassword).getEcommerceApi();
        console.log("✅ Ecommerce destino configurado:", gateway.platformName);
        const stockRepository = new StockRepository_1.StockRepository(pool, STOCK_TABLE);
        const syncService = new FeatureValueCombinationStockSyncService_1.FeatureValueCombinationStockSyncService(prestashop.products, prestashop.combinations, prestashop.productOptions, prestashop.productValues, stockRepository, gateway, allowedWarehouses);
        await syncService.syncByFeatureValue({
            featureId,
            featureValueId,
            manufacturerId,
            pageSize: Number(PAGE_SIZE) || 250,
            concurrency: Number(CONCURRENCY) || 3,
            fromOffset: Number(FROM_OFFSET) || 0,
            maxPages: Number(MAX_PAGES) || 0,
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
    console.error("❌ syncStockByFeatureValue fatal:", error);
    process.exit(1);
});
//# sourceMappingURL=syncStockByFeatureValue.js.map