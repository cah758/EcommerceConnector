"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readEcommercePlatform = readEcommercePlatform;
exports.createConfiguredEcommerceGateway = createConfiguredEcommerceGateway;
const EcommerceConnector_1 = require("../EcommerceConnector");
const PrestashopStockGateway_1 = require("../Ecommerce/Prestashop/Gateway/PrestashopStockGateway");
function readEcommercePlatform() {
    const platform = String(process.env.ECOMMERCE_PLATFORM ?? "prestashop")
        .toLowerCase()
        .trim();
    if (platform !== "prestashop" && platform !== "shopify") {
        throw new Error(`ECOMMERCE_PLATFORM no soportado: ${process.env.ECOMMERCE_PLATFORM}. Usa prestashop o shopify.`);
    }
    return platform;
}
function createConfiguredEcommerceGateway() {
    const platform = readEcommercePlatform();
    if (platform === "prestashop") {
        const { PRESTASHOP_BASE_URL = "", PRESTASHOP_API_KEY = "", PRESTASHOP_SHOP_PASSWORD = "", } = process.env;
        if (!PRESTASHOP_BASE_URL || !PRESTASHOP_API_KEY) {
            throw new Error("Faltan PRESTASHOP_BASE_URL o PRESTASHOP_API_KEY en .env");
        }
        const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", PRESTASHOP_BASE_URL, PRESTASHOP_API_KEY, PRESTASHOP_SHOP_PASSWORD);
        const prestashop = ecommerce.getEcommerceApi();
        const gateway = new PrestashopStockGateway_1.PrestashopStockGateway(prestashop.combinations, prestashop.stocks, prestashop.productOptions, prestashop.productValues);
        return { platform, gateway, ecommerceApi: prestashop };
    }
    const { SHOPIFY_SHOP_DOMAIN = "", SHOPIFY_BASE_URL = "", SHOPIFY_ACCESS_TOKEN = "", SHOPIFY_LOCATION_ID = "", } = process.env;
    if (!(SHOPIFY_SHOP_DOMAIN || SHOPIFY_BASE_URL) || !SHOPIFY_ACCESS_TOKEN || !SHOPIFY_LOCATION_ID) {
        throw new Error("Faltan SHOPIFY_SHOP_DOMAIN/SHOPIFY_BASE_URL, SHOPIFY_ACCESS_TOKEN o SHOPIFY_LOCATION_ID en .env");
    }
    const ecommerce = new EcommerceConnector_1.EcommerceConnector("shopify", SHOPIFY_BASE_URL || SHOPIFY_SHOP_DOMAIN, SHOPIFY_ACCESS_TOKEN, SHOPIFY_LOCATION_ID);
    const shopify = ecommerce.getEcommerceApi();
    return { platform, gateway: shopify.stockGateway, ecommerceApi: shopify };
}
//# sourceMappingURL=ecommerceGatewayFactory.js.map