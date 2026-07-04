"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// src/index.ts
require("dotenv/config");
const mssql_1 = __importDefault(require("mssql"));
const kafkajs_1 = require("kafkajs");
const EcommerceConnector_1 = require("./EcommerceConnector");
const StructuredConfig_1 = require("./Config/StructuredConfig");
const PrestashopStockGateway_1 = require("./Ecommerce/Prestashop/Gateway/PrestashopStockGateway");
const StockRepository_1 = require("./Repositories/SqlServer/StockRepository");
const StocksSyncService_1 = require("./Services/Stock/StocksSyncService");
// ----------------------------
// Helpers
// ----------------------------
function getDebeziumPayload(raw) {
    // Algunos setups vienen como { payload: {...} }, otros vienen plano
    return raw?.payload ?? raw;
}
function isStocksTopic(topic) {
    return topic.toUpperCase().endsWith(".DBO.STOCKS");
}
function pickService(prestashop, candidates) {
    for (const c of candidates) {
        if (prestashop?.[c])
            return prestashop[c];
    }
    return null;
}
// ----------------------------
// Main
// ----------------------------
async function main() {
    const { STOCK_DEBOUNCE_MS = "400" } = process.env;
    const kafkaConfig = (0, StructuredConfig_1.getKafkaConfig)();
    const brokers = kafkaConfig.brokers;
    const topics = kafkaConfig.topics;
    const allowedWarehouses = (0, StructuredConfig_1.getAllowedWarehouseCodes)();
    const ecommercePlatform = (0, StructuredConfig_1.getEcommercePlatform)();
    const prestashopCredentials = (0, StructuredConfig_1.getPrestashopCredentials)();
    const shopifyCredentials = (0, StructuredConfig_1.getShopifyCredentials)();
    if (ecommercePlatform === "prestashop" && (!prestashopCredentials.baseUrl || !prestashopCredentials.apiKey)) {
        throw new Error("Faltan credenciales PrestaShop en config.ecommerce o .env");
    }
    if (ecommercePlatform === "shopify" && (!shopifyCredentials.shopDomainOrBaseUrl || !shopifyCredentials.accessToken || !shopifyCredentials.locationId)) {
        throw new Error("Faltan credenciales Shopify en config.ecommerce/warehouses o .env");
    }
    if (!allowedWarehouses.length) {
        console.warn("⚠️ ALLOWED_WAREHOUSES está vacío: el stock calculado será 0 siempre.");
    }
    // ============================
    // 1) Conexión SQL Server
    // ============================
    const pool = await mssql_1.default.connect((0, StructuredConfig_1.getSqlServerConfig)());
    console.log("✅ Conectado a SQL Server");
    // ============================
    // 2) Ecommerce destino via EcommerceConnector
    // ============================
    let stockGateway;
    if (ecommercePlatform === "prestashop") {
        const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", prestashopCredentials.baseUrl, prestashopCredentials.apiKey, prestashopCredentials.shopPassword);
        const prestashop = ecommerce.getEcommerceApi();
        // Resolver servicios por nombres (tolerante)
        const combinationService = pickService(prestashop, [
            "combinations",
            "combinationService",
            "CombinationService",
        ]);
        const stockService = pickService(prestashop, [
            "stocks", // ✅ tu nombre real
            "stock",
            "stockAvailables",
            "stockService",
            "StockService",
        ]);
        const productOptionService = pickService(prestashop, [
            "productOptions", // ✅ tu nombre real
            "productOptionService",
            "ProductOptionService",
        ]);
        const productOptionValueService = pickService(prestashop, [
            "productValues", // ✅ tu nombre real
            "productOptionValues",
            "productOptionValueService",
            "ProductOptionValueService",
        ]);
        // Verificación MVP
        if (!combinationService || !stockService || !productOptionService || !productOptionValueService) {
            console.error("❌ No he podido localizar todos los services necesarios en prestashop = ecommerce.getEcommerceApi()");
            console.error("Servicios encontrados:", Object.keys(prestashop ?? {}));
            console.error("Necesito (con algún nombre equivalente): combinations, stock, productOptions, productOptionValues");
            process.exit(1);
        }
        stockGateway = new PrestashopStockGateway_1.PrestashopStockGateway(combinationService, stockService, productOptionService, productOptionValueService);
    }
    else if (ecommercePlatform === "shopify") {
        const ecommerce = new EcommerceConnector_1.EcommerceConnector("shopify", shopifyCredentials.shopDomainOrBaseUrl, shopifyCredentials.accessToken, shopifyCredentials.locationId);
        const shopify = ecommerce.getEcommerceApi();
        stockGateway = shopify.stockGateway;
    }
    else {
        throw new Error(`ECOMMERCE_PLATFORM no soportado: ${ecommercePlatform}`);
    }
    console.log("✅ Ecommerce destino configurado:", stockGateway.platformName);
    // ============================
    // 3) Repositorio SQL + SyncService
    // ============================
    const sqlRepo = new StockRepository_1.StockRepository(pool);
    const syncService = new StocksSyncService_1.StockSyncService(sqlRepo, stockGateway, allowedWarehouses, Number(STOCK_DEBOUNCE_MS));
    // ============================
    // 4) Kafka Consumer
    // ============================
    const kafka = new kafkajs_1.Kafka({
        clientId: kafkaConfig.clientId,
        brokers,
        ssl: kafkaConfig.ssl,
        sasl: kafkaConfig.username && kafkaConfig.password
            ? {
                mechanism: (kafkaConfig.saslMechanism ?? "plain"),
                username: kafkaConfig.username,
                password: kafkaConfig.password,
            }
            : undefined,
        logLevel: kafkajs_1.logLevel.INFO,
    });
    const consumer = kafka.consumer({ groupId: kafkaConfig.groupId });
    await consumer.connect();
    for (const topic of topics) {
        await consumer.subscribe({ topic, fromBeginning: false });
    }
    console.log("✅ Consumidor Kafka conectado. Escuchando topics:", topics);
    await consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
            if (!message.value)
                return;
            try {
                const raw = JSON.parse(message.value.toString());
                const event = getDebeziumPayload(raw);
                if (!isStocksTopic(topic))
                    return;
                const op = event?.op; // c/u/d/r
                const payload = event?.after ?? event?.before;
                if (!payload)
                    return;
                const productId = Number(payload.CODARTICULO);
                const talla = String(payload.TALLA ?? "");
                const color = String(payload.COLOR ?? "");
                console.log("📥 STOCKS event", {
                    topic,
                    partition,
                    offset: message.offset,
                    op,
                    productId,
                    talla,
                    color,
                });
                syncService.notifyChange({ productId, talla, color });
            }
            catch (err) {
                console.error("❌ Error procesando mensaje Kafka:", err);
            }
        },
    });
    // ============================
    // 5) Graceful shutdown
    // ============================
    const shutdown = async () => {
        console.log("🛑 Cerrando...");
        try {
            await consumer.disconnect();
        }
        catch { }
        try {
            await pool.close();
        }
        catch { }
        process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}
main().catch((err) => {
    console.error("❌ Error fatal:", err);
    process.exit(1);
});
//# sourceMappingURL=App.js.map