import { traducir } from './tx';

type OperacionCashback = 'creacion' | 'venta' | 'devolucion';

export function traducirErrorCashback(error: unknown, operacion: OperacionCashback): string {
  const detalle = traducir(error);
  if (!/^(?:unexpected error|networkerror when attempting to fetch resource|failed to fetch|load failed)\.?$/i.test(detalle)) {
    return detalle;
  }

  const contexto = operacion === 'creacion'
    ? 'Revisa la actividad de tu wallet en Explorer antes de volver a crear el token.'
    : operacion === 'venta'
      ? 'Consulta si el SKU ya aparece en el historial del cliente y revisa los saldos antes de volver a registrar la venta.'
      : 'Consulta si la venta sigue activa y revisa los saldos antes de volver a solicitar la devolución.';
  return 'No pudimos verificar el resultado de la operación. ' + contexto + ' Detalle recibido: ' + detalle;
}
