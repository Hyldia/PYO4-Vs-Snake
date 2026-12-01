/*
 * Objetivo: Mostrar el menú principal del jugador
 * Entrada: Nickname del jugador y funciones para crear partida, unirse o ver el ranking
 * Salida: Menú con las tres opciones del juego
 * Restricciones: El jugador ya debe haber ingresado su nickname
 */
function Inicio({ jugador, onCrearPartida, onUnirse, onVerRanking }) {
    return (
        <main className="contenedor">
            <section className="tarjeta inicio">
                <p className="saludo">Jugador: <strong>{jugador}</strong></p>
                <h1>VS SNAKE</h1>

                <nav className="menu-inicio">
                    <button type="button" className="boton-menu" onClick={onCrearPartida}>
                        <span className="boton-menu-titulo">Crear partida</span>
                        <span className="boton-menu-texto">Elige el modo y espera a los demás</span>
                    </button>
                    <button type="button" className="boton-menu" onClick={onUnirse}>
                        <span className="boton-menu-titulo">Unirse</span>
                        <span className="boton-menu-texto">Busca una partida abierta</span>
                    </button>
                    <button type="button" className="boton-menu secundario" onClick={onVerRanking}>
                        <span className="boton-menu-titulo">Ranking</span>
                        <span className="boton-menu-texto">Ganadores de partidas anteriores</span>
                    </button>
                </nav>
            </section>
        </main>
    )
}

export default Inicio