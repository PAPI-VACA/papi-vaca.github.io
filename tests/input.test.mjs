import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createInput } from '../carros/js/input.js';

// Elemento de mentira: guarda los oyentes y deja dispararlos a mano.
function fakeStage(w = 800, h = 400) {
  const handlers = {};
  const el = {
    addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); },
    removeEventListener: (type, fn) => { handlers[type] = (handlers[type] || []).filter((f) => f !== fn); },
  };
  const fire = (type, touches) => {
    const ev = { changedTouches: touches, touches, preventDefault() {}, type };
    for (const fn of handlers[type] || []) fn(ev);
  };
  const input = createInput(el, { size: () => ({ w, h }) });
  input.attach();
  return { input, fire, w, h };
}
const touch = (identifier, clientX, clientY) => ({ identifier, clientX, clientY });

test('cada dedo manda solo en su control', () => {
  const { input, fire } = fakeStage();
  fire('touchstart', [touch(1, 760, 360)]);          // pulgar derecho: gas
  fire('touchstart', [touch(2, 150, 300)]);          // pulgar izquierdo: volante
  fire('touchmove', [touch(2, 230, 300)]);           // y lo arrastra
  const read = input.read();
  assert.equal(read.throttle, 1, 'el gas debería estar a fondo');
  assert.ok(read.steer > 0, `el volante debería girar: ${read.steer}`);
});

test('touchcancel suelta el control', () => {
  const { input, fire } = fakeStage();
  fire('touchstart', [touch(1, 760, 360)]);
  assert.equal(input.read().throttle, 1);
  fire('touchcancel', [touch(1, 760, 360)]);
  assert.equal(input.read().throttle, 0, 'el gas se quedó pegado');
});

test('soltar el dedo fuera del botón también suelta', () => {
  const { input, fire } = fakeStage();
  fire('touchstart', [touch(7, 760, 360)]);
  assert.equal(input.read().throttle, 1);
  fire('touchend', [touch(7, 20, 20)]);              // levanta el dedo lejísimos
  assert.equal(input.read().throttle, 0, 'el gas se quedó pegado');
});

test('el volante da -1 a la izquierda del todo y 1 a la derecha del todo', () => {
  const { input, fire } = fakeStage();
  fire('touchstart', [touch(3, 150, 300)]);
  fire('touchmove', [touch(3, 0, 300)]);
  assert.equal(input.read().steer, -1);
  fire('touchmove', [touch(3, 400, 300)]);
  assert.equal(input.read().steer, 1);
});
