"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleError = handleError;
/**
 * Maneja errores y los registra en la consola.
 * @param error - El error capturado.
 */
function handleError(error) {
    if (error.response) {
        // Errores de respuesta de la API (4xx, 5xx)
        console.error('Error en la respuesta de la API:');
        console.error('Estado:', error.response.status);
        console.error('Datos:', error.response.data);
        console.error('Encabezados:', error.response.headers);
    }
    else if (error.request) {
        // Error en la solicitud (sin respuesta)
        console.error('No se recibió respuesta de la API:');
        console.error('Solicitud:', error.request);
    }
    else {
        // Error inesperado (problemas en el código)
        console.error('Error inesperado:');
        console.error('Mensaje:', error.message);
    }
    console.error('Configuración de error:', error.config);
    throw new Error(`Error en la solicitud: ${error.message}`);
}
//# sourceMappingURL=ErrorHandler.js.map