import { ApiService} from "../../Core/ApiService";
import {ECategory} from "../../Models/ECategory";
import {CategoryServiceBase} from "../Base/CategoryServiceBase";
import console from "node:console";
import {handleError} from "../../Utils/ErrorHandler";
import {filterNonWritableFields} from "../../Utils/Utils";

export class CategoryService implements CategoryServiceBase{
    private api: ApiService;
    nonWritableFields = [
        'level_depth',
        'nb_products_recursive'

    ];

    constructor(apiService: ApiService) {
        this.api = apiService;
    }

    /**
     * Crea una nueva categoría.
     * @param category Datos de la categoría.
     * @returns ID de la categoría creada.
     */
    public async create(category: ECategory): Promise<number> {
        try {
            const response = await this.api.post('categories',  category );
            return response.prestashop?.category?.id;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtiene una categoría por ID.
     * @param id ID de la categoría.
     * @returns Datos de la categoría.
     */
    public async getById(id: number): Promise<ECategory> {
        try {
            const response = await this.api.get(`categories/${id}`);
            return response.prestashop?.category;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtiene todas las categorías.
     * @returns Lista de categorías.
     */
    public async getAll(): Promise<ECategory[]> {
        try {
            const response = await this.api.get('categories', { params: { display: 'full' } });
            const categories = response.data?.prestashop?.categories?.category;
            return Array.isArray(categories) ? categories : [categories];
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Actualiza una categoría existente.
     * @param id ID de la categoría a actualizar.
     * @param category Datos a actualizar.
     */
    public async update(id: number, category: ECategory): Promise<ECategory> {
        try {
            const filteredData = filterNonWritableFields(this.nonWritableFields, category);

            const response = await this.api.put('categories', id, filteredData );
            return response.prestashop?.category;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Elimina una categoría por ID.
     * @param id ID de la categoría.
     */
    public async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`categories/${id}`);
        } catch (error) {
          handleError(error);

        }
    }

    async getByFilter(filters: Record<string, string | number>): Promise<ECategory[] | null> {
        try {
            // Construir manualmente los parámetros de la consulta
            const queryParams = Object.entries(filters)
                .map(([key, value]) => `filter[${key}]=[${value}]`)
                .join('&');

            // Agregar parámetros adicionales, como display=full
            const queryString = `${queryParams}&display=full`;

            // Construir la URL completa
            const url = `/categories?${queryString}`;

            // Realizar la solicitud
            const response = await this.api.get(url);

            // Verificar si hay resultados
            const categories = response.prestashop?.categories?.category;

            if (!categories) {
                return null;
            }

            // Manejar múltiples resultados
            return Array.isArray(categories) ? categories as ECategory[] : [categories as ECategory];
        } catch (error) {
            handleError(error);
        }
    }
}
