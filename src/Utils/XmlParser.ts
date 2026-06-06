import * as xml2js from 'xml2js';
import {Language} from "../Models/ECommon";

// Convierte un objeto JS a XML respetando la estructura de PrestaShop
export function toXml(data: any, rootName = 'prestashop', entityName: string) {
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
            ...transformMultilanguageFields(data)  // Formatea campos multilanguage
        }
    };
    //return builder.buildObject({ [rootName]: entityXml });
    return builder.buildObject(entityXml);
}

// Convierte de XML a objeto JS (parse XML -> JSON)
export function fromXml(xml: string) {
    return new Promise((resolve, reject) => {
        xml2js.parseString(xml, { explicitArray: false }, (err, result) => {
            if (err) reject(err);
            else resolve(result);
        });
    });
}
// Revisa que sea un array de { language: { id, value } },
// donde id sea número o string numérica, y value un string.
function isLanguageField(field: any): boolean {
    return (
        field &&
        typeof field === 'object' &&
        field.language &&
        // Aceptamos id como number o string que contenga dígitos
        (
            typeof field.language.id === 'number' ||
            (typeof field.language.id === 'string' && /^[0-9]+$/.test(field.language.id))
        ) &&
        typeof field.language.value === 'string'
    );
}



// Aplica la transformación en los campos que sean arrays de language-fields.
export function transformMultilanguageFields(data: any): any {
    const transformed: any = {};

    for (const key in data) {
        const value = data[key];

        // Verificamos que sea un array no vacío y que todos sus elementos cumplan isLanguageField
        if (Array.isArray(value) && value.length > 0 && value.every(isLanguageField)) {
            // Construimos la estructura <key><language id="X">Texto</language></key>
            transformed[key] = {
                language: value.map((entry: any) => ({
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
export function normalizePrestaShopResponse(data: any): any {
    if (!data || typeof data !== 'object') return data;

    if (Array.isArray(data)) {
        return data.map(normalizePrestaShopResponse);
    }

    const normalizedData: any = {};
    for (const key in data) {
        if (!data.hasOwnProperty(key)) continue;

        const value = data[key];

        // 🔹 Extraer valores anidados en { _: "value" }
        if (typeof value === 'object' && value !== null) {
            if ('_' in value) {
                normalizedData[key] = value._; // Extraer el valor real
            } else if ('$' in value) {
                normalizedData[key] = value.$.id ? Number(value.$.id) : value.$; // Extraer ID si existe
            } else {
                normalizedData[key] = normalizePrestaShopResponse(value); // Recursivo
            }
        } else {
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
function normalizeLanguageField(field: any): Language[] {
    if (!field || !field.language) return [];

    // Si solo hay un idioma, lo convertimos en array
    const languages = Array.isArray(field.language) ? field.language : [field.language];

    return languages.map((lang: any) => ({
        language: {
            id: lang.$?.id ? Number(lang.$.id) : 1, // Si tiene ID, convertirlo a número
            value: lang._ || lang // Extraer valor del nodo
        }
    }));
}

