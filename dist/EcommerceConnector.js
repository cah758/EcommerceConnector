"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EcommerceConnector = void 0;
const Prestashop_1 = require("./Ecommerce/Prestashop/Prestashop");
const Shopify_1 = require("./Ecommerce/Shopify/Shopify");
class EcommerceConnector {
    api;
    ecommerce;
    constructor(platform, url, user, password) {
        switch (platform.toLowerCase()) {
            case "prestashop":
                this.ecommerce = new Prestashop_1.Prestashop(url, user);
                break;
            case "shopify":
                // user = SHOPIFY_ACCESS_TOKEN, password = SHOPIFY_LOCATION_ID
                this.ecommerce = new Shopify_1.Shopify(url, user, password);
                break;
            default:
                throw new Error(`Plataforma no soportada: ${platform}`);
        }
    }
    getEcommerceApi() {
        return this.ecommerce;
    }
}
exports.EcommerceConnector = EcommerceConnector;
//# sourceMappingURL=EcommerceConnector.js.map