"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const EcommerceConnector_1 = require("./EcommerceConnector");
const StructuredConfig_1 = require("./Config/StructuredConfig");
const { baseUrl, apiKey, shopPassword } = (0, StructuredConfig_1.getPrestashopCredentials)();
if (!baseUrl || !apiKey) {
    throw new Error("Configura PrestaShop mediante ECOMMERCE_STRUCTURED_CONFIG o PRESTASHOP_BASE_URL/PRESTASHOP_API_KEY antes de ejecutar esta prueba.");
}
const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", baseUrl, apiKey, shopPassword);
const prestashop = ecommerce.getEcommerceApi();
async function run() {
    const newProduct = {
        id: 999,
        name: [
            { language: { id: 1, value: "Otro Producto de prueba por API" } }
        ],
        reference: "otra prueba",
        price: "49.99",
        id_category_default: "1",
        id_tax_rules_group: "1",
        state: "1",
        active: "1",
        description: [
            { language: { id: 1, value: "Descripción del producto" } }
        ],
        associations: {
            categories: [
                { category: { id: 5 } }
            ]
        }
    };
    await prestashop.products.create(newProduct);
    console.log("Producto creado exitosamente.");
}
run();
//# sourceMappingURL=prueba.js.map