const test = require('node:test')
const assert = require('node:assert/strict')
const { aFilaRanking } = require('../src/services/serviceResultados')

test('arma la fila del ranking con el ganador de la partida', () => {
    const fila = aFilaRanking({
        codigo: '111111',
        nombrePartida: 'Final',
        ganador: 'Ana',
        empate: false,
        largoGanador: 9,
        tematica: 'clasica',
        tipoJuego: 'longitud',
        fecha: new Date('2026-11-29'),
        jugadores: [{ nickname: 'Ana', largo: 9 }, { nickname: 'Beto', largo: 4 }],
    })

    assert.equal(fila.ganador, 'Ana')
    assert.deepEqual(fila.empatados, [])
    assert.equal(fila.largo, 9)
    assert.equal(fila.tipoJuego, 'longitud')
    assert.equal(fila.codigo, '111111')
})

test('en un empate deja el ganador en null y lista a los empatados', () => {
    const fila = aFilaRanking({
        codigo: '222222',
        ganador: null,
        empate: true,
        largoGanador: 5,
        tematica: 'clasica',
        tipoJuego: 'tiempo',
        jugadores: [
            { nickname: 'Ana', largo: 5 },
            { nickname: 'Beto', largo: 5 },
            { nickname: 'Caro', largo: 2 },
        ],
    })

    assert.equal(fila.ganador, null)
    assert.deepEqual(fila.empatados, ['Ana', 'Beto'])
    assert.equal(fila.largo, 5)
})