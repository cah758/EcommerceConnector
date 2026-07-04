"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readEcommercePlatform = readEcommercePlatform;
exports.createConfiguredEcommerceGateway = createConfiguredEcommerceGateway;
const EcommerceConnector_1 = require("../EcommerceConnector");
const PrestashopStockGateway_1 = require("../Ecommerce/Prestashop/Gateway/PrestashopStockGateway");
const StructuredConfig_1 = require("../Config/StructuredConfig");
function readEcommercePlatform() {
    return (0, StructuredConfig_1.getEcommercePlatform)();
}
function createConfiguredEcommerceGateway() {
    const platform = readEcommercePlatform();
    if (platform === "prestashop") {
        const { baseUrl, apiKey, shopPassword } = (0, StructuredConfig_1.getPrestashopCredentials)();
        if (!baseUrl || !apiKey) {
            throw new Error("Faltan credenciales PrestaShop: config.ecommerce.baseUrl/apiKey o PRESTASHOP_BASE_URL/PRESTASHOP_API_KEY");
        }
        const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", baseUrl, apiKey, shopPassword);
        const prestashop = ecommerce.getEcommerceApi();
        const gateway = new PrestashopStockGateway_1.PrestashopStockGateway(prestashop.combinations, prestashop.stocks, prestashop.productOptions, prestashop.productValues);
        return { platform, gateway, ecommerceApi: prestashop };
    }
    const { shopDomainOrBaseUrl, accessToken, locationId } = (0, StructuredConfig_1.getShopifyCredentials)();
    if (!shopDomainOrBaseUrl || !accessToken || !locationId) {
        throw new Error("Faltan credenciales Shopify: config.ecommerce.shopDomain/accessToken + locationId/warehouses[0].ecommerceLocationId");
    }
    const ecommerce = new EcommerceConnector_1.EcommerceConnector("shopify", shopDomainOrBaseUrl, accessToken, locationId);
    const shopify = ecommerce.getEcommerceApi();
    return { platform, gateway: shopify.stockGateway, ecommerceApi: shopify };
}
//# sourceMappingURL=ecommerceGatewayFactory.js.map