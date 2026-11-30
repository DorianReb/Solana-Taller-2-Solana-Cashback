import assert from 'node:assert/strict';
import { test } from 'node:test';
import { traducirErrorCashback } from '../src/solana/erroresCashback';
import { ErrorConfirmacionPendiente, traducir } from '../src/solana/tx';

test('el error genérico de una venta sugiere verificar el SKU y conserva el detalle recibido', () => {
  const mensaje = traducirErrorCashback(new Error('Unexpected error'), 'venta');
  assert.match(mensaje, /si el SKU ya aparece/);
  assert.match(mensaje, /Unexpected error/);
  assert.doesNotMatch(mensaje, /duplicad[oa]/i);
});

test('un error de transporte durante una devolución indica consultar antes de reintentar', () => {
  const mensaje = traducirErrorCashback(new TypeError('NetworkError when attempting to fetch resource.'), 'devolucion');
  assert.match(mensaje, /si la venta sigue activa/);
  assert.match(mensaje, /NetworkError when attempting to fetch resource/);
});

test('los errores específicos y la confirmación pendiente conservan su traducción', () => {
  const pendiente = new ErrorConfirmacionPendiente('firma-de-prueba', new Error('Failed to fetch'));
  const duplicado = new Error('account already in use');
  assert.equal(traducirErrorCashback(pendiente, 'creacion'), traducir(pendiente));
  assert.equal(traducirErrorCashback(duplicado, 'venta'), traducir(duplicado));
});
