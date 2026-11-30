import { API_URL } from './autenticacion'

/*
 * Objetivo: Pedir al servidor el ranking de ganadores
 * Entrada: No recibe parámetros
 * Salida: Promesa con la lista de filas del ranking
 * Restricciones: Lanza un error si el servidor no responde bien
 */
export async function obtenerRanking() {
    const response = await fetch(`${API_URL}/api/ranking`)
    const resultado = await response.json()

    if (!response.ok) {
        throw new Error(resultado.error || 'No se pudo consultar el ranking.')
    }

    return resultado
}