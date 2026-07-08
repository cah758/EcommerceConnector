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
    const { 
    // Kafka
    KAFKA_BROKERS = "192.168.5.198:29092", KAFKA_CLIENT_ID = "marketplace", KAFKA_GROUP_ID = "marketplace-grupodrop-es", KAFKA_TOPICS = "sincronizacion-conector-hermanos-pena.TIENDASDROP_2022.dbo.STOCKS", 
    // SQL Server
    SQL_HOST = "192.168.10.229", SQL_PORT = "1433", SQL_DB = "TIENDASDROP", SQL_USER = "dbzTiendasDrop", SQL_PASSWORD = "vago cemento abogado lingote poseer cama utopía tajo anillo opción dama galería", SQL_ENCRYPT = "false", SQL_TRUST_CERT = "true", 
    // Ecommerce destino: prestashop | shopify
    ECOMMERCE_PLATFORM = "prestashop", 
    // PrestaShop
    PRESTASHOP_BASE_URL = "https://thesouthwear.com/api", PRESTASHOP_API_KEY = "UW8W7WCXK6PAW2AEFSERLNU1KJKTBPG2", PRESTASHOP_SHOP_PASSWORD = "", 
    // Shopify
    SHOPIFY_SHOP_DOMAIN = "", SHOPIFY_BASE_URL = "", SHOPIFY_ACCESS_TOKEN = "", SHOPIFY_LOCATION_ID = "", 
    // Almacenes permitidos
    ALLOWED_WAREHOUSES = "A,A1,A2,A3,A4,A5,A6,A7,A8,A9", 
    // Debounce
    STOCK_DEBOUNCE_MS = "400", } = process.env;
    const brokers = KAFKA_BROKERS.split(",").map((s) => s.trim()).filter(Boolean);
    const topics = KAFKA_TOPICS.split(",").map((s) => s.trim()).filter(Boolean);
    const allowedWarehouses = ALLOWED_WAREHOUSES.split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const ecommercePlatform = ECOMMERCE_PLATFORM.toLowerCase().trim();
    if (ecommercePlatform === "prestashop" && (!PRESTASHOP_BASE_URL || !PRESTASHOP_API_KEY)) {
        throw new Error("Faltan PRESTASHOP_BASE_URL o PRESTASHOP_API_KEY en .env");
    }
    if (ecommercePlatform === "shopify" && (!(SHOPIFY_SHOP_DOMAIN || SHOPIFY_BASE_URL) || !SHOPIFY_ACCESS_TOKEN || !SHOPIFY_LOCATION_ID)) {
        throw new Error("Faltan SHOPIFY_SHOP_DOMAIN/SHOPIFY_BASE_URL, SHOPIFY_ACCESS_TOKEN o SHOPIFY_LOCATION_ID en .env");
    }
    if (!SQL_PASSWORD) {
        throw new Error("Falta SQL_PASSWORD en .env");
    }
    if (!allowedWarehouses.length) {
        console.warn("⚠️ ALLOWED_WAREHOUSES está vacío: el stock calculado será 0 siempre.");
    }
    // ============================
    // 1) Conexión SQL Server
    // ============================
    const pool = await mssql_1.default.connect({
        user: SQL_USER,
        password: SQL_PASSWORD,
        server: SQL_HOST,
        port: Number(SQL_PORT),
        database: SQL_DB,
        options: {
            encrypt: SQL_ENCRYPT === "true",
            trustServerCertificate: SQL_TRUST_CERT === "true",
        },
        pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
    });
    console.log("✅ Conectado a SQL Server");
    // ============================
    // 2) Ecommerce destino via EcommerceConnector
    // ============================
    let stockGateway;
    if (ecommercePlatform === "prestashop") {
        const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", PRESTASHOP_BASE_URL, PRESTASHOP_API_KEY, PRESTASHOP_SHOP_PASSWORD);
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
        const ecommerce = new EcommerceConnector_1.EcommerceConnector("shopify", SHOPIFY_BASE_URL || SHOPIFY_SHOP_DOMAIN, SHOPIFY_ACCESS_TOKEN, SHOPIFY_LOCATION_ID);
        const shopify = ecommerce.getEcommerceApi();
        stockGateway = shopify.stockGateway;
    }
    else {
        throw new Error(`ECOMMERCE_PLATFORM no soportado: ${ECOMMERCE_PLATFORM}`);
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
        clientId: KAFKA_CLIENT_ID,
        brokers,
        logLevel: kafkajs_1.logLevel.INFO,
    });
    const consumer = kafka.consumer({ groupId: KAFKA_GROUP_ID });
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