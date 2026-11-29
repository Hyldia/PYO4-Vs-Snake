const test = require('node:test')
const assert = require('node:assert/strict')
const { Serpiente } = require('../src/utils/serpiente')
const { tick } = require('../src/utils/logicaTablero')

const PARAMETROS = { celdasPerdidasPorChoque: 2 }

/*
 * Objetivo: Crear una serpiente que ya se está moviendo hacia la derecha
 * Entrada: Nickname y posición inicial
 * Salida: Instancia de Serpiente activa
 * Restricciones: Solo se usa en las pruebas
 */
function serpienteActiva(nickname, x, y) {
    const serpiente = new Serpiente(nickname, '#ec4899', { x, y }, 'right')
    serpiente.estado = 'activa'
    return serpiente
}

test('cuenta la comida que se come cada serpiente', () => {
    const serpiente = serpienteActiva('Ana', 5, 5)
    const estado = {
        tablero: { ancho: 22, alto: 22 },
        serpientes: [serpiente],
        comida: [{ x: 6, y: 5 }, { x: 7, y: 5 }],
        venenos: [],
    }

    tick(estado, PARAMETROS)
    tick(estado, PARAMETROS)

    assert.equal(serpiente.comidaConsumida, 2)
    assert.equal(serpiente.venenoConsumido, 0)
    assert.equal(serpiente.aJSON().comida, 2)
})

test('cuenta el veneno que se come cada serpiente', () => {
    const serpiente = serpienteActiva('Beto', 5, 5)
    const estado = {
        tablero: { ancho: 22, alto: 22 },
        serpientes: [serpiente],
        comida: [],
        venenos: [{ x: 6, y: 5 }],
    }

    tick(estado, PARAMETROS)

    assert.equal(serpiente.venenoConsumido, 1)
    assert.equal(serpiente.comidaConsumida, 0)
    assert.equal(serpiente.aJSON().veneno, 1)
})