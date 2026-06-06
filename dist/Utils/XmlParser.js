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
exports.toXml = toXml;
exports.fromXml = fromXml;
exports.transformMultilanguageFields = transformMultilanguageFields;
exports.normalizePrestaShopResponse = normalizePrestaShopResponse;
const xml2js = __importStar(require("xml2js"));
// Convierte un objeto JS a XML respetando la estructura de PrestaShop
function toXml(data, rootName = 'prestashop', entityName) {
    const builder = new xml2js.Builder({
        rootName,
        renderOpts: { 'pretty': true },
        xmldec: { version: '1.0', encoding: 'UTF-8' },
        headless: false
    });
    // Estructura genérica para cualquier entidad (product, combination, etc.)
    const entityXml = {
        $: {
            'xmlns:xlink': 'http://www.w3.org/1999/xlink'
        },
        [entityName]: {
            ...data,
            ...transformMultilanguageFields(data) // Formatea campos multilanguage
        }
    };
    //return builder.buildObject({ [rootName]: entityXml });
    return builder.buildObject(entityXml);
}
// Convierte de XML a objeto JS (parse XML -> JSON)
function fromXml(xml) {
    return new Promise((resolve, reject) => {
        xml2js.parseString(xml, { explicitArray: false }, (err, result) => {
            if (err)
                reject(err);
            else
                resolve(result);
        });
    });
}
// Revisa que sea un array de { language: { id, value } },
// donde id sea número o string numérica, y value un string.
function isLanguageField(field) {
    return (field &&
        typeof field === 'object' &&
        field.language &&
        // Aceptamos id como number o string que contenga dígitos
        (typeof field.language.id === 'number' ||
            (typeof field.language.id === 'string' && /^[0-9]+$/.test(field.language.id))) &&
        typeof field.language.value === 'string');
}
// Aplica la transformación en los campos que sean arrays de language-fields.
function transformMultilanguageFields(data) {
    const transformed = {};
    for (const key in data) {
        const value = data[key];
        // Verificamos que sea un array no vacío y que todos sus elementos cumplan isLanguageField
        if (Array.isArray(value) && value.length > 0 && value.every(isLanguageField)) {
            // Construimos la estructura <key><language id="X">Texto</language></key>
            transformed[key] = {
                language: value.map((entry) => ({
                    _: entry.language.value,
                    $: { id: String(entry.language.id) } // Convertimos a string por si venía como número
                }))
            };
        }
    }
    return transformed;
}
/**
 * Normaliza la respuesta JSON obtenida desde la API de PrestaShop.
 * Convierte valores anidados y asegura que los arrays se procesen correctamente.
 */
/**
 * Normaliza la respuesta JSON obtenida desde la API de PrestaShop.
 * Convierte valores anidados, asegura arrays correctos y tipa correctamente los valores.
 */
function normalizePrestaShopResponse(data) {
    if (!data || typeof data !== 'object')
        return data;
    if (Array.isArray(data)) {
        return data.map(normalizePrestaShopResponse);
    }
    const normalizedData = {};
    for (const key in data) {
        if (!data.hasOwnProperty(key))
            continue;
        const value = data[key];
        // 🔹 Extraer valores anidados en { _: "value" }
        if (typeof value === 'object' && value !== null) {
            if ('_' in value) {
                normalizedData[key] = value._; // Extraer el valor real
            }
            else if ('$' in value) {
                normalizedData[key] = value.$.id ? Number(value.$.id) : value.$; // Extraer ID si existe
            }
            else {
                normalizedData[key] = normalizePrestaShopResponse(value); // Recursivo
            }
        }
        else {
            normalizedData[key] = value;
        }
    }
    // 🔹 Convertir IDs y posiciones a número si existen
    const numericFields = ['id', 'id_product_option', 'id_attribute_group', 'position', 'id_category', 'id_order'];
    numericFields.forEach((field) => {
        if (field in normalizedData) {
            normalizedData[field] = Number(normalizedData[field]);
        }
    });
    // 🔹 Asegurar que `name`, `description`, `public_name`, etc. sean arrays multilanguage
    const multilanguageFields = ['name', 'description', 'public_name', 'meta_title', 'meta_description'];
    multilanguageFields.forEach((field) => {
        if (field in normalizedData) {
            normalizedData[field] = normalizeLanguageField(normalizedData[field]);
        }
    });
    return normalizedData;
}
/**
 * Convierte un campo multilanguage en un array estructurado correctamente.
 */
function normalizeLanguageField(field) {
    if (!field || !field.language)
        return [];
    // Si solo hay un idioma, lo convertimos en array
    const languages = Array.isArray(field.language) ? field.language : [field.language];
    return languages.map((lang) => ({
        language: {
            id: lang.$?.id ? Number(lang.$.id) : 1, // Si tiene ID, convertirlo a número
            value: lang._ || lang // Extraer valor del nodo
        }
    }));
}
//# sourceMappingURL=XmlParser.js.map