/*
 * Objetivo: Calcular cuántos segundos faltan para que una partida expire
 * Entrada:
        - Fecha límite en milisegundos
        - Fecha actual en milisegundos
 * Salida:
        - Cantidad de segundos restantes.
        - null si la fecha de expiración no es válida.
 * Restricciones:
        - Nunca devuelve un valor negativo.
 */
export function calcularSegundosRestantes(expiraPartida, ahora) {
    if (!Number.isFinite(expiraPartida)) { // Verifica que la fecha de expiración sea un número válido
        return null
    }
    // Convierte la diferencia de milisegundos a segundos y evita valores negativos
    return Math.max(0, Math.ceil((expiraPartida - ahora) / 1000))
}

/*
 * Objetivo: Convertir una cantidad de segundos al formato MM:SS
 * Entrada: Tiempo expresado en segundos
 * Salida:
        - Texto con formato "MM:SS"
        - "--:--" cuando no hay tiempo disponible
 * Restricciones: Los minutos y segundos siempre se muestran con dos digitos
 */
export function formatearTiempo(segundos) {
    if (segundos === null) {
        return '--:--'
    }
    const minutos = Math.floor(segundos / 60)
    const restoSegundos = segundos % 60
    // Completa con ceros a la izquierda para manteter el formato MM:SS.
    return `${String(minutos).padStart(2, '0')}:${String(restoSegundos).padStart(2, '0')}`
}