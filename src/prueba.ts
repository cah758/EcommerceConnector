import {EcommerceConnector} from "./EcommerceConnector";
import {EProduct} from "./Models/EProduct";
import * as console from "node:console";

// Configuración de prueba
const baseURL = 'https://thesouthwear.com/api';
const apiKey = 'UW8W7WCXK6PAW2AEFSERLNU1KJKTBPG2';

const ecommerce = new EcommerceConnector("prestashop", baseURL,apiKey, "");

const prestashop = ecommerce.getEcommerceApi();
const filters = {
    ean13: '999999999',
    supplier_reference: 'REF12345',
};

async function run() {
// 1. Crear un nuevo producto
   // log('Creando un nuevo producto...');
    const newProduct: EProduct = {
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
