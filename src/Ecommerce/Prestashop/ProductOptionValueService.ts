import {ProductOptionValueServiceBase} from "../Base/ProductOptionValueServiceBase";
import {ApiService} from "../../Core/ApiService";
import { ProductOptionValue} from "../../Models/EProduct";
import {handleError} from "../../Utils/ErrorHandler";
import {normalizePrestaShopResponse} from "../../Utils/XmlParser";
import * as console from "node:console";

export class ProductOptionValueService implements ProductOptionValueServiceBase {
    private api: ApiService;

    constructor(apiService: ApiService) {
        this.api = apiService;
    }

    /**
     * Crea un nuevo valor de opción de producto.
     * @param productOptionValue Datos del valor a crear.
     * @returns ID del valor creado.
     */
    public async create(productOptionValue: ProductOptionValue): Promise<number> {
        try {
            const response = await this.api.post('product_option_values', productOptionValue);
            return response.data?.product_option_value?.id;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtiene un valor de opción de producto por ID.
     * @param id ID del valor.
     * @returns Datos del valor de opción de producto.
     */
    public async getById(id: number): Promise<any> {
        try {
            const response = await this.api.get(`product_option_values/${id}`);
            return response.prestashop.product_option_value;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtiene todos los valores de opciones de producto.
     * @returns Lista de valores de opciones de producto.
     */
    public async getAll(): Promise<ProductOptionValue[]> {
        try {
            const response = await this.api.get('product_option_values?display=full');

            let values = response.prestashop?.product_option_values?.product_option_value;
            values = (normalizePrestaShopResponse(values));
            values = Array.isArray(values) ? values : values ? [values] : [];

            return values;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Actualiza un valor de opción de producto existente.
     * @param id ID del valor a actualizar.
     * @param productOptionValue Datos a actualizar.
     */
    public async update(id: number, productOptionValue: ProductOptionValue): Promise<ProductOptionValue> {
        try {
            const response = await this.api.put('product_option_values', id,  productOptionValue );
            return response.prestashop?.product_option_value;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Elimina un valor de opción de producto por ID.
     * @param id ID del valor.
     */
    public async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`product_option_values/${id}`);
        } catch (error) {
            handleError(error);
        }
    }

    public async getByFilter(filters: Record<string, string | number>): Promise<ProductOptionValue[] | null> {
        try {
            // Construir manualmente los parámetros de la consulta
            const queryParams = Object.entries(filters)
                .map(([key, value]) => `filter[${key}]=[${value}]`)
                .join('&');

            // Agregar parámetros adicionales, como display=full
            const queryString = `${queryParams}&display=full`;

            // Construir la URL completa
            const url = `/product_option_values?${queryString}`;

            // Realizar la solicitud
            const response = await this.api.get(url);

            // Verificar si hay resultados
            const product_option_values = response.prestashop?.product_option_values?.product_option_value;

            if (!product_option_values) {
                console.log(`[LOG]: No se encontró ningún ProductOption con los filtros proporcionados:`, filters);
                return null;
            }

            // Manejar múltiples resultados
            return Array.isArray(product_option_values) ? product_option_values as ProductOptionValue[] : [product_option_values as ProductOptionValue];
        } catch (error) {
            handleError(error);
        }
    }
}
