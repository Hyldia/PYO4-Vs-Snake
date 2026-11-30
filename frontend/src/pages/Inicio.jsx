/*
 * Objetivo: Mostrar el menú principal del jugador
 * Entrada: Nickname del jugador y funciones para crear partida, unirse o ver el ranking
 * Salida: Pantalla de inicio con las tres opciones del juego
 * Restricciones: El jugador ya debe haber ingresado su nickname
 */
function Inicio({ jugador, onCrearPartida, onUnirse, onVerRanking }) {
    return (
        <main className="contenedor">
            <section className="tarjeta inicio">
                <h1>¡Bienvenido, {jugador}!</h1>
                <p>¿Qué quieres hacer?</p>

                <div className="opciones-juego">
                    <article className="opcion-juego">
                        <h2>Crear partida</h2>
                        <p>Inicia una nueva partida y espera a tus amigos.</p>
                        <button type="button" onClick={onCrearPartida}>
                            Crear partida
                        </button>
                    </article>
                    <article className="opcion-juego">
                        <h2>Unirse a una partida</h2>
                        <p>Entra a una partida creada por otro jugador.</p>
                        <button type="button" onClick={onUnirse}>
                            Unirse a una partida
                        </button>
                    </article>
                    <article className="opcion-juego">
                        <h2>Ver ranking</h2>
                        <p>Consulta los ganadores de las partidas anteriores.</p>
                        <button type="button" onClick={onVerRanking}>
                            Ver ranking
                        </button>
                    </article>
                </div>
            </section>
        </main>
    )
}

export default Inicio