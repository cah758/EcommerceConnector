"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getStructuredConfig = getStructuredConfig;
exports.getEcommerceConfig = getEcommerceConfig;
exports.getEcommercePlatform = getEcommercePlatform;
exports.getActiveWarehouses = getActiveWarehouses;
exports.getAllowedWarehouseCodes = getAllowedWarehouseCodes;
exports.getPrimaryEcommerceLocationId = getPrimaryEcommerceLocationId;
exports.getSqlServerConfig = getSqlServerConfig;
exports.getKafkaConfig = getKafkaConfig;
exports.getPrestashopCredentials = getPrestashopCredentials;
exports.getShopifyCredentials = getShopifyCredentials;
exports.toBoolean = toBoolean;
function readJsonConfig() {
    const raw = process.env.ECOMMERCE_STRUCTURED_CONFIG || process.env.ECOMMERCE_GUI_CONNECTION;
    if (!raw)
        return undefined;
    try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object")
            return parsed;
    }
    catch (error) {
        throw new Error(`ECOMMERCE_STRUCTURED_CONFIG no es JSON válido: ${error instanceof Error ? error.message : String(error)}`);
    }
    return undefined;
}
function getStructuredConfig() {
    return readJsonConfig() ?? {};
}
function getEcommerceConfig() {
    return getStructuredConfig().ecommerce ?? {};
}
function getEcommercePlatform() {
    const platform = String(process.env.ECOMMERCE_PLATFORM ?? "prestashop").toLowerCase().trim();
    if (platform !== "prestashop" && platform !== "shopify") {
        throw new Error(`ECOMMERCE_PLATFORM no soportado: ${process.env.ECOMMERCE_PLATFORM}. Usa prestashop o shopify.`);
    }
    return platform;
}
function getActiveWarehouses() {
    const structured = getStructuredConfig();
    const fromStructured = structured.warehouses ?? [];
    if (fromStructured.length) {
        return [...fromStructured]
            .filter((warehouse) => warehouse.enabled !== false && String(warehouse.erpWarehouseCode ?? "").trim())
            .sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));
    }
    const fromEnv = (process.env.ALLOWED_WAREHOUSES || process.env.ECOMMERCE_GUI_WAREHOUSE_CODES || "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
    return fromEnv.map((erpWarehouseCode, index) => ({
        id: erpWarehouseCode,
        name: erpWarehouseCode,
        erpWarehouseCode,
        enabled: true,
        priority: index + 1,
    }));
}
function getAllowedWarehouseCodes() {
    return getActiveWarehouses().map((warehouse) => String(warehouse.erpWarehouseCode).trim()).filter(Boolean);
}
function getPrimaryEcommerceLocationId() {
    const ecommerce = getEcommerceConfig();
    return String(ecommerce.locationId ?? getActiveWarehouses()[0]?.ecommerceLocationId ?? process.env.SHOPIFY_LOCATION_ID ?? "").trim();
}
function getSqlServerConfig() {
    const sqlServer = getStructuredConfig().sqlServer ?? {};
    const host = String(sqlServer.host ?? process.env.SQLSERVER_HOST ?? process.env.SQL_HOST ?? "").trim();
    const database = String(sqlServer.database ?? process.env.SQLSERVER_DATABASE ?? process.env.SQL_DB ?? "").trim();
    const username = String(sqlServer.username ?? process.env.SQLSERVER_USER ?? process.env.SQLSERVER_USERNAME ?? process.env.SQL_USER ?? "").trim();
    const password = String(sqlServer.password ?? process.env.SQLSERVER_PASSWORD ?? process.env.SQL_PASSWORD ?? "");
    if (!host)
        throw new Error("Falta SQL Server host en configuración estructurada o SQL_HOST/SQLSERVER_HOST");
    if (!database)
        throw new Error("Falta SQL Server database en configuración estructurada o SQL_DB/SQLSERVER_DATABASE");
    if (!username)
        throw new Error("Falta SQL Server username en configuración estructurada o SQL_USER/SQLSERVER_USER");
    if (!password)
        throw new Error("Falta SQL Server password en configuración estructurada o SQL_PASSWORD/SQLSERVER_PASSWORD");
    return {
        server: host,
        port: Number(sqlServer.port ?? process.env.SQLSERVER_PORT ?? process.env.SQL_PORT ?? 1433),
        user: username,
        password,
        database,
        options: {
            encrypt: toBoolean(sqlServer.encrypt ?? process.env.SQLSERVER_ENCRYPT ?? process.env.SQL_ENCRYPT, true),
            trustServerCertificate: toBoolean(sqlServer.trustServerCertificate ?? process.env.SQLSERVER_TRUST_SERVER_CERTIFICATE ?? process.env.SQL_TRUST_CERT, true),
        },
        pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
    };
}
function getKafkaConfig() {
    const kafka = getStructuredConfig().kafka ?? {};
    const brokers = kafka.brokers?.length
        ? kafka.brokers
        : String(process.env.KAFKA_BROKERS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    const topics = kafka.topics?.length
        ? kafka.topics
        : String(process.env.KAFKA_TOPICS ?? kafka.stockTopic ?? process.env.KAFKA_STOCK_TOPIC ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    return {
        brokers,
        topics,
        clientId: String(kafka.clientId ?? process.env.KAFKA_CLIENT_ID ?? "ecommerce-connector"),
        groupId: String(kafka.groupId ?? process.env.KAFKA_GROUP_ID ?? "ecommerce-connector"),
        username: kafka.username ?? process.env.KAFKA_USERNAME,
        password: kafka.password ?? process.env.KAFKA_PASSWORD,
        ssl: toBoolean(kafka.ssl ?? process.env.KAFKA_SSL, false),
        saslMechanism: kafka.saslMechanism ?? process.env.KAFKA_SASL_MECHANISM,
    };
}
function getPrestashopCredentials() {
    const ecommerce = getEcommerceConfig();
    return {
        baseUrl: String(ecommerce.baseUrl ?? process.env.PRESTASHOP_BASE_URL ?? "").trim(),
        apiKey: String(ecommerce.apiKey ?? process.env.PRESTASHOP_API_KEY ?? "").trim(),
        shopPassword: String(ecommerce.shopPassword ?? process.env.PRESTASHOP_SHOP_PASSWORD ?? ""),
    };
}
function getShopifyCredentials() {
    const ecommerce = getEcommerceConfig();
    return {
        shopDomainOrBaseUrl: String(ecommerce.shopDomain ?? ecommerce.baseUrl ?? process.env.SHOPIFY_SHOP_DOMAIN ?? process.env.SHOPIFY_BASE_URL ?? "").trim(),
        accessToken: String(ecommerce.accessToken ?? process.env.SHOPIFY_ACCESS_TOKEN ?? "").trim(),
        locationId: getPrimaryEcommerceLocationId(),
        apiVersion: String(ecommerce.apiVersion ?? process.env.SHOPIFY_API_VERSION ?? "2025-01"),
        activateInventoryIfMissing: toBoolean(ecommerce.activateInventoryIfMissing ?? process.env.SHOPIFY_ACTIVATE_INVENTORY_IF_MISSING, false),
    };
}
function toBoolean(value, fallback = false) {
    if (value === undefined || value === null || value === "")
        return fallback;
    if (typeof value === "boolean")
        return value;
    return ["1", "true", "yes", "si", "sí"].includes(String(value).toLowerCase());
}
//# sourceMappingURL=StructuredConfig.js.map