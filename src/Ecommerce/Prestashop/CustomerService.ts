import {CustomerServiceBase} from "../Base/CustomerServiceBase";
import { ApiService } from '../../Core/ApiService';
import {ECustomer} from "../../Models/ECustomer";
import {handleError} from "../../Utils/ErrorHandler";

export class CustomerService implements CustomerServiceBase{
    private api: ApiService;

    constructor(api: ApiService) {
        this.api = api;
    }

    // Obtener cliente por ID
    async getById(id: number): Promise<ECustomer> {
        try {
            const response = await this.api.get(`/customers/${id}`);
            return response.prestashop.customer;
        } catch (error) {
            handleError(error);
        }

    }

    async getByFilter(filters: Record<string, string | number>): Promise<ECustomer[] | null> {
        try {
            // Construir manualmente los parámetros de la consulta
            const queryParams = Object.entries(filters)
                .map(([key, value]) => `filter[${key}]=[${value}]`)
                .join('&');

            // Agregar parámetros adicionales, como display=full
            const queryString = `${queryParams}&display=full`;

            // Construir la URL completa
            const url = `/customers?${queryString}`;

            // Realizar la solicitud
            const response = await this.api.get(url);

            // Verificar si hay resultados
            const customers = response.prestashop?.customers?.customer;

            if (!customers) {
                return null;
            }

            // Manejar múltiples resultados
            return Array.isArray(customers) ? customers as ECustomer[] : [customers as ECustomer];
        } catch (error) {
            handleError(error);
        }
    }

    // Crear nuevo cliente
    async create(customer: ECustomer): Promise<number> {
        try {
            const response = await this.api.post('customer', customer);
            return response.prestashop?.customer?.id;
        } catch (error) {
            handleError(error);
        }

    }

    // Actualizar cliente existente
    async update(id: number, customer: ECustomer): Promise<ECustomer> {
        try {
            const response = await this.api.put('customer', id, customer);
            return response.prestashop?.customer;
        } catch (error) {
            handleError(error);
        }

    }

    // Eliminar cliente por ID
    async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`/customers/${id}`);
        } catch (error) {
            handleError(error);
        }

    }

    async getAll(): Promise<ECustomer[]> {
        try {
            const response = await this.api.get(`/customers`);
            return Array.isArray(response.prestashop.customers.customer)
                ? response.prestashop.customers.customer
                : [response.prestashop.customers.customer];
        } catch (error) {
            handleError(error);
        }

    }


}
