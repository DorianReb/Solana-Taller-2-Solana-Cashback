# Pruebas manuales antes de clase

Se realizan en Devnet, con el IDL real y una wallet de práctica. Estas pruebas siguen pendientes hasta conectar ese despliegue; no quedan acreditadas por ejecutar las pruebas unitarias.

## Preparación

- Importar IDL; ejecutar `npm run clase:resuelto` y `npm run verificar`.
- Abrir la app en el navegador con la wallet instalada.
- Confirmar el RPC de Devnet y disponer de SOL de prueba.
- Elegir un nombre nuevo de negocio, de hasta 30 bytes UTF-8.

## Recorrido funcional

| Caso | Resultado esperado |
| --- | --- |
| Consultar saldo sin conectar wallet | Lectura pública; ninguna firma. |
| Pegar una dirección inválida | Error comprensible; la página sigue operativa. |
| Crear registro | Confirmación y lectura del registro de esa autoridad. |
| Crear Ana | Cliente ID 1; dirección presente en Registro. |
| Vender CAF01 por 50 | Venta presente, compras activas 1 y cuenta Venta decodificable. |
| Corregir importe a 55 | Mismo SKU y PDA, monto actualizado. |
| Repetir CAF01 antes de devolverlo | Rechazo del programa; no se informa éxito ni se duplica el historial. |
| Cancelar una solicitud en la wallet | Aviso de cancelación; no se anuncia operación confirmada. |
| Hacer devolución | Se cierra Venta, desaparece del historial y compras disminuye. |
| Registrar CAF01 después de devolverlo | Puede crearse otra vez porque la cuenta anterior se cerró. |
| Consultar otra autoridad desde la app | Lectura permitida; formularios de escritura deshabilitados. |

El bloqueo visual de otra autoridad no demuestra por sí mismo el control onchain. Para documentarlo, utiliza también el cliente de Playground de los días 1–2 y una cuenta/autoridad que no corresponda; comprueba que las restricciones del programa rechacen el intento.

## Estados de error que hay que explicar

- Un fallo de preflight puede detectarse antes de que una transacción llegue a procesarse. No siempre habrá una transacción fallida visible en Explorer.
- Una firma enviada no equivale a ejecución exitosa; el resultado de confirmación incluye `err`.
- Si se pierde la confirmación, consulta la firma antes de repetir la operación.
- Un fallo de lectura después de confirmar no revierte una operación ya ejecutada.

## Evidencia para la sesión y el milestone

Guarda código/revisión utilizados, Program ID, direcciones públicas de las cuentas, firmas cuando existan, resultado esperado y resultado observado. Para rechazos de preflight pueden servir los logs y la explicación de la restricción que los causó.

No incluyas claves privadas, frases de recuperación ni datos personales reales de clientes.

## Taller 2. Cashback en Devnet

El recorrido se realizó en Devnet el 29 de noviembre de 2026. Consulta las [evidencias verificadas](../evidencias/taller-2-cashback/README.md) para ver los resultados. Usa únicamente el registro **Cafe WayLearn D1**, Program ID `56JhnVS8ZYWpNnio1kz3YpoZTxUPEHxmpy366ZK4tHjk` y cuenta de registro `8XDtfPE6AKSKPiKXEFnqnyzhaxs1tAhoU87GGuBFio3S`.

### Preparar el navegador

1. Abre PowerShell en la raíz del repositorio y ejecuta el servidor local.

   ```powershell
   npm.cmd run dev -- --host localhost --port 5174 --strictPort
   ```

2. Abre `http://localhost:5174` en una pestaña normal con Solflare. Conecta la cuenta del negocio que tiene SOL de Devnet. Comprueba que la app muestre **Devnet verificada** y el Program ID indicado en el pie.
3. En **Registro de ventas**, conserva **Cafe WayLearn D1** y pulsa **Consultar registro**. Comprueba la PDA, los 3 clientes, las 5 ventas de partida y la suma de 221 unidades. Usa el cliente **1 (Silvino)** y comprueba que no tenga ventas activas con los SKU `CBK01` y `CBK02`. Si alguno ya existe, elige otro SKU libre de hasta 5 bytes y úsalo en los pasos correspondientes.
4. Prepara la segunda wallet y copia su dirección pública. Mantén conectada la cuenta del negocio en la app durante el recorrido. El negocio pagará la creación de la ATA y la segunda wallet solo recibirá el cashback.

### Ejecutar el recorrido

| Paso | Acción en el navegador | Resultado esperado |
| --- | --- | --- |
| 1. Crear el mint | Abre **Cashback**. Conserva **Cafe WayLearn D1** y **CBK**. Pulsa **Crear token y reserva** y revisa la solicitud en Solflare antes de aprobarla. | Una solicitud en Solflare. Al confirmar, aparecen el mint y **1,000,000 CBK**. El keypair del mint aporta la segunda firma de la transacción automáticamente. |
| 2. Configurar | Escribe **5** en **Porcentaje de cashback por compra** y pulsa **Guardar porcentaje**. En **Saldo de un cliente**, pega la segunda wallet y pulsa **Consultar cashback**. | El panel muestra que 100 unidades generan 5 tokens. La segunda wallet tiene saldo inicial **0 CBK** si usaste un mint nuevo. |
| 3. Vender | En **Registro de ventas → Registrar venta**, introduce ID **1**, SKU **CBK01**, descripción **Prueba cashback** e importe **45**. Pega la segunda wallet en **¿Dónde quieres recibir tu recompensa?** y aprueba la operación. | **Cashback enviado: 2.25 tokens.** Explorer muestra el registro de la venta, la creación idempotente de la ATA y `TransferChecked` en una misma transacción. La lista pasa a **6 ventas y 266 unidades**. |
| 4. Consultar | En **Cashback**, consulta de nuevo la segunda wallet. | Cliente **2.25 CBK** y reserva **999,997.75 CBK**. La lectura no solicita firma. |
| 5. Probar el duplicado | Vuelve a intentar la misma venta con ID **1**, SKU **CBK01**, importe **45** y la misma wallet de recompensa. Vuelve a consultar los saldos. | La venta se rechaza. Sigue habiendo **6 ventas**, el cliente conserva **2.25 CBK** y la reserva sigue en **999,997.75 CBK**. Si el rechazo ocurre en preflight, guarda el error que muestra la app o Solflare. |
| 6. Devolver | En **Registro de ventas → Devolución**, indica ID **1** y SKU **CBK01**. Pega la misma dirección en **Wallet que recibió la recompensa** y aprueba con la wallet del negocio. | **Cashback recuperado: 2.25 tokens.** La firma del cliente no se solicita. Explorer muestra el cierre de la venta y `TransferChecked` en una sola transacción. Cliente **0 CBK**, reserva **1,000,000 CBK** y el registro vuelve a **5 ventas y 221 unidades**. |
| 7. Verificar el flujo original | Registra **CBK02**, ID **1**, descripción **Prueba sin cashback**, importe **45**, dejando la recompensa vacía. En **Corregir importe**, cambia solo **CBK02** a **46**. Finalmente, devuelve **CBK02** con el campo de recompensa vacío. | La venta, la corrección y la devolución se confirman mediante el flujo original. Los saldos CBK no cambian. Después de devolver el SKU de prueba se recupera el estado de **3 clientes, 5 ventas y 221 unidades**. |

Si la app informa que no pudo confirmar el resultado, abre la firma en Explorer y verifica el estado antes de volver a enviar. En ventas y devoluciones, completa ID y SKU antes de pegar la wallet. El campo se limpia al cambiar de operación o de cuenta de venta para evitar reutilizar una dirección por error.

### Guardar evidencias

1. Captura del estado inicial, con el nombre del negocio y las ventas existentes.
2. Captura del panel **Cashback** con mint, reserva inicial y 5 %. Guarda la firma de creación y el enlace a Explorer en Devnet. Comprueba las extensiones y autoridades en los datos del mint o en las instrucciones de creación.
3. Guarda la firma de la venta y una captura de sus tres instrucciones en Explorer. Captura el saldo del cliente antes y después del intento duplicado y el mensaje de rechazo. Si el duplicado tiene firma, guarda también ese enlace.
4. Guarda la firma de la devolución y la evidencia de sus dos instrucciones. Captura los saldos restaurados, la comprobación del flujo sin cashback y el estado final del registro.
5. Registra los resultados observados junto a los esperados, la revisión del código y el Program ID. Usa solo direcciones públicas de prueba.
