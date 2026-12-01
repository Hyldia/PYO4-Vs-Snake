import { useState } from 'react'
import { autenticarNickname } from '../services/autenticacion'

/*
 * Objetivo: Mostrar la pantalla de entrada donde el jugador escribe su nickname
 * Entrada: Función que se llama cuando el nickname es aceptado
 * Salida: Pantalla con el campo del nickname y el botón para entrar
 * Restricciones: El nickname debe tener entre 1 y 30 caracteres y no puede estar en uso
 */
function Autenticacion({ onIngresar }) {
    const [nickname, setNickname] = useState('')
    const [error, setError] = useState('')
    const [cargando, setCargando] = useState(false)

    /*
     * Objetivo: Enviar el nickname al servidor para revisar que no esté repetido
     * Entrada: Evento submit del formulario
     * Salida: No retorna valor; llama a onIngresar o muestra el error
     * Restricciones: No envía nada si el nickname está vacío
     */
    async function handleSubmit(event) {
        event.preventDefault()
        const nombre = nickname.trim()
        if (!nombre) return

        setError('')
        setCargando(true)
        try {
            const jugador = await autenticarNickname(nombre)
            onIngresar(jugador)
        } catch (error) {
            setError(error.message || 'No se pudo conectar con el servidor.')
        } finally {
            setCargando(false)
        }
    }

    return (
        <div className="contenedor">
        <div className="tarjeta tarjeta-entrada">
            <div className="serpiente-logo" aria-hidden="true">
                <span /><span /><span /><span /><span className="cabeza" /><span className="manzana" />
            </div>
            <h1>VS SNAKE</h1>

            <p>Escribe un nickname para jugar.</p>

            <form onSubmit={handleSubmit}>
                <input
                    type="text"
                    placeholder="Ej. serpiente_veloz"
                    value={nickname}
                    maxLength={30}
                    onChange={(event) => setNickname(event.target.value)}
                    required
                />
                <button type="submit" disabled={cargando}>
                    {cargando ? 'Verificando...' : 'Entrar'}
                </button>
                {error && <p className="error-autenticacion" role="alert">{error}</p>}
            </form>
        </div>
        </div>
    );
}

export default Autenticacion;