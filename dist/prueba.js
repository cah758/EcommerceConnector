"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const EcommerceConnector_1 = require("./EcommerceConnector");
const console = __importStar(require("node:console"));
// Configuración de prueba
const baseURL = 'https://thesouthwear.com/api';
const apiKey = 'UW8W7WCXK6PAW2AEFSERLNU1KJKTBPG2';
const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", baseURL, apiKey, "");
const prestashop = ecommerce.getEcommerceApi();
const filters = {
    ean13: '999999999',
    supplier_reference: 'REF12345',
};
async function run() {
    // 1. Crear un nuevo producto
    // log('Creando un nuevo producto...');
    const newProduct = {
        id: 999,
        name: [
            { language: { id: 1, value: 'Otro Producto de prueba por API' } }
        ],
        reference: 'otra prueba',
        price: '49.99',
        id_category_default: '1',
        id_tax_rules_group: '1',
        state: '1',
        active: '1',
        description: [
            { language: { id: 1, value: 'Descripción del producto' } }
        ],
        associations: {
            categories: [
                { category: { id: 5 } }
            ]
        }
    };
    await prestashop.products.create(newProduct);
    console.log('Producto creado exitosamente.');
}
run();
//# sourceMappingURL=prueba.js.map