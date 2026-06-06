"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EcommerceConnector = void 0;
const Prestashop_1 = require("./Ecommerce/Prestashop/Prestashop");
class EcommerceConnector {
    api;
    ecommerce;
    constructor(platform, url, user, password) {
        switch (platform.toLowerCase()) {
            case "prestashop":
                this.ecommerce = new Prestashop_1.Prestashop(url, user);
                break;
            default:
                throw new Error("Plataforma no soportada");
        }
    }
    getEcommerceApi() {
        return this.ecommerce;
    }
}
exports.EcommerceConnector = EcommerceConnector;
//# sourceMappingURL=EcommerceConnector.js.map