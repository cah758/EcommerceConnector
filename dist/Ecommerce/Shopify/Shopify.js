"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Shopify = void 0;
const EcommerceBase_1 = require("../Base/EcommerceBase");
const ShopifyApiService_1 = require("./ShopifyApiService");
const ShopifyStockGateway_1 = require("./Gateway/ShopifyStockGateway");
/**
 * Implementación Shopify manteniendo la misma entrada pública que PrestaShop:
 * EcommerceConnector("shopify", shopDomain/baseUrl, accessToken, locationId)
 */
class Shopify extends EcommerceBase_1.EcommerceBase {
    api;
    stockGateway;
    constructor(shopDomainOrBaseUrl, accessToken, locationId, apiVersion = process.env.SHOPIFY_API_VERSION ?? "2025-01") {
        super();
        this.api = new ShopifyApiService_1.ShopifyApiService(shopDomainOrBaseUrl, accessToken, apiVersion);
        this.stockGateway = new ShopifyStockGateway_1.ShopifyStockGateway(this.api, locationId, process.env.SHOPIFY_ACTIVATE_INVENTORY_IF_MISSING === "true");
    }
}
exports.Shopify = Shopify;
//# sourceMappingURL=Shopify.js.map