import type { Config } from '@jest/types';

const config: Config.InitialOptions = {
    // Usa ts-jest para que Jest entienda TypeScript
    preset: 'ts-jest',

    // Define el entorno de prueba; para Node suele ser 'node'
    testEnvironment: 'node',

    // Raíces donde Jest buscará los archivos de prueba
    roots: ['<rootDir>/test'],

    // Extensiones de archivos que Jest reconocerá
    moduleFileExtensions: ['ts', 'js', 'json', 'node'],

    // Transforma los archivos TypeScript usando ts-jest
    transform: {
        '^.+\\.tsx?$': 'ts-jest',
    },

    // Si necesitas configurar un mapeo de módulos o paths (opcional)
    // moduleNameMapper: {
    //   '^@/(.*)$': '<rootDir>/src/$1'
    // },

    // Otras opciones que consideres necesarias...
};

export default config;
