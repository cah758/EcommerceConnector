import {ProductOptionServiceBase} from "../Base/ProductOptionServiceBase";
import {ProductOption} from "../../Models/EProduct";
import {ApiService} from "../../Core/ApiService";
import {handleError} from "../../Utils/ErrorHandler";
import console from "node:console";


export class ProductOptionService  implements ProductOptionServiceBase {
    private api: ApiService;

    constructor(apiService: ApiService) {
        this.api = apiService;
    }

    /**
     * Crea una nueva opción de producto.
     * @param productOption Datos de la nueva opción.
     * @returns ID de la opción creada.
     */
    public async create(productOption: ProductOption): Promise<number> {
        try {
            const response = await this.api.post('product_options', productOption );
            return response.data?.product_option?.id;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtiene una opción de producto por ID.
     * @param id ID de la opción.
     * @returns Datos de la opción de producto.
     */
    public async getById(id: number): Promise<ProductOption> {
        try {
            const response = await this.api.get(`product_options/${id}`);
            return response.data?.product_option;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtiene todas las opciones de producto.
     * @returns Lista de opciones de producto.
     */
    public async getAll(): Promise<ProductOption[]> {
        try {
            const response = await this.api.get('product_options', { params: { display: 'full' } });
            const options = response.data?.prestashop?.product_options?.product_option;
            return Array.isArray(options) ? options : [options];
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Actualiza una opción de producto existente.
     * @param id ID de la opción a actualizar.
     * @param productOption Datos a actualizar.
     */
    public async update(id: number, productOption: ProductOption): Promise<ProductOption> {
        try {
            const response = await this.api.put('product_options', id, { product_option: productOption });
            return response.data?.product_option;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Elimina una opción de producto por ID.
     * @param id ID de la opción.
     */
    public async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`product_options/${id}`);
        } catch (error) {
            handleError(error);
        }
    }

    public async getByFilter(filters: Record<string, string | number>): Promise<ProductOption[] | null> {
        try {
            // Construir manualmente los parámetros de la consulta
            const queryParams = Object.entries(filters)
                .map(([key, value]) => `filter[${key}]=[${value}]`)
                .join('&');

            // Agregar parámetros adicionales, como display=full
            const queryString = `${queryParams}&display=full`;

            // Construir la URL completa
            const url = `/product_options?${queryString}`;

            // Realizar la solicitud
            const response = await this.api.get(url);

            // Verificar si hay resultados
            const product_options = response.prestashop?.product_options?.product_option;

            if (!product_options) {
                console.log(`[LOG]: No se encontró ningún ProductOption con los filtros proporcionados:`, filters);
                return null;
            }

            // Manejar múltiples resultados
            return Array.isArray(product_options) ? product_options as ProductOption[] : [product_options as ProductOption];
        } catch (error) {
            handleError(error);
        }
    }
}

