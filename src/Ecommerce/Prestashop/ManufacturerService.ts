import { ApiService } from '../../Core/ApiService';
import { EManufacturer } from '../../Models/EManufacturer';
import {ManufacturerServiceBase} from "../Base/ManufacturerServiceBase";
import {handleError} from "../../Utils/ErrorHandler";
import {ECustomer} from "../../Models/ECustomer";

export class ManufacturerService implements  ManufacturerServiceBase{
    private api: ApiService;

    constructor(api: ApiService) {
        this.api = api;
    }

    // Obtener fabricante por ID
    async getById(id: number): Promise<EManufacturer> {
        try {
            const response = await this.api.get(`/manufacturers/${id}`);
            return response.prestashop.manufacturer;
        } catch (error) {
            handleError(error);
        }

    }

    // Obtener todos los fabricantes
    async getAll(): Promise<EManufacturer[]> {
        try {
            const response = await this.api.get(`/manufacturers`);
            return Array.isArray(response.prestashop.manufacturers.manufacturer)
                ? response.prestashop.manufacturers.manufacturer
                : [response.prestashop.manufacturers.manufacturer];
        } catch (error) {
            handleError(error);
        }

    }

    // Crear nuevo fabricante
    async create(manufacturer: EManufacturer): Promise<number> {
        try {
            const response =await this.api.post('manufacturer', manufacturer);
            return response.prestashop?.manufacturer?.id;
        } catch (error) {
            handleError(error);
        }
    }

    // Actualizar fabricante existente
    async update(id: number, manufacturer: EManufacturer): Promise<EManufacturer> {
        try {
            const response = await this.api.put('manufacturer', id, manufacturer);
            return response.prestashop?.manufacturer;
        } catch (error) {
            handleError(error);
        }
    }

    // Eliminar fabricante por ID
    async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`/manufacturers/${id}`);
        } catch (error) {
            handleError(error);
        }

    }

    async getByFilter(filters: Record<string, string | number>): Promise<EManufacturer[] | null> {
        try {
            // Construir manualmente los parámetros de la consulta
            const queryParams = Object.entries(filters)
                .map(([key, value]) => `filter[${key}]=[${value}]`)
                .join('&');

            // Agregar parámetros adicionales, como display=full
            const queryString = `${queryParams}&display=full`;

            // Construir la URL completa
            const url = `/manufacturers?${queryString}`;

            // Realizar la solicitud
            const response = await this.api.get(url);

            // Verificar si hay resultados
            const manufacturers = response.prestashop?.manufacturers?.manufacturer;

            if (!manufacturers) {
                return null;
            }

            // Manejar múltiples resultados
            return Array.isArray(manufacturers) ? manufacturers as ECustomer[] : [manufacturers as ECustomer];
        } catch (error) {
            handleError(error);
        }
    }
}
