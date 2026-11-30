# Evidencias del Taller 2 · Cashback en Devnet

Las pruebas manuales se realizaron el **29 de noviembre de 2026**, hora de Ciudad de México, con Solflare y la app en `http://localhost:5174`. La verificación posterior usó el RPC público de Devnet con compromiso `finalized`. El archivo [devnet-rpc.json](./devnet-rpc.json) resume las lecturas, las firmas, las instrucciones, las autoridades y los saldos en unidades base. Sus fechas se guardan en UTC.

## Transacciones verificadas

| Operación | Resultado de Devnet | Slot | Tamaño y comisión | Evidencia |
| --- | --- | ---: | --- | --- |
| Creación del mint y reserva | Finalizada. Creó el mint y emitió 1,000,000 CBK a la reserva con `MintToChecked`. Firmaron el negocio y el mint nuevo. | 527808668 | 675 bytes · 0.00001 SOL | [Creación](https://explorer.solana.com/tx/r4hkWQkiqAjSdkrWfLFpYm9mHeFtcK8YT4BY6PySURb9AfLGC5vQMvaezwNnagkL25Xbqd1JSNmJViShcUhwTDP?cluster=devnet) |
| Venta `CBK01`, cliente 1, importe 45 | Finalizada. Registró la venta, creó la ATA idempotente y transfirió 2.25 CBK. Solo firmó el negocio. | 527811252 | 615 bytes · 0.00008 SOL | [Venta](https://explorer.solana.com/tx/53WR7DhhVCgqdtcrg8UdHRw3urzz1VxUdYLTafMJQBWCJYfGKFaU4KMkBeX1jx3yhNnkMwuSM7qAPMZYCz4JTEeN?cluster=devnet) |
| Devolución `CBK01` | Finalizada. Cerró la cuenta de venta y transfirió 2.25 CBK del cliente a la reserva. Solo firmó el negocio. | 527812630 | 485 bytes · 0.00008 SOL | [Devolución](https://explorer.solana.com/tx/5PyEu2tGMm54aRM5KPpZt4j7vCc69PE52PF6bpvBhYbwnvP7QnT5oDs5o99F1QiXXdPvKNurum3yt4cys7PAKEWA?cluster=devnet) |

La venta real incluye dos instrucciones de `ComputeBudget` además de las tres de la aplicación. La devolución incluye dos de `ComputeBudget` además de las dos de la aplicación. Las comisiones son los valores de `meta.fee` del RPC.

El historial de `CBK02` confirma la [venta sin cashback](https://explorer.solana.com/tx/2BhmETVUTzJ1UGx7sfnCeHnhZms1duHgZQuYQgqdYWLMJaJzBt67qnTsdCtSQykU6KcS2sisrFvvku1xDoHrTYTi?cluster=devnet), la [corrección de 45 a 46](https://explorer.solana.com/tx/2F9CTD6KUs5zFBqCMarPpJD92G7jA8zhDugTtNvxuuZ5QZfs3WoQx2hZHnhSA92ZCHXDpVRnzUthVeaHyo3XR13x?cluster=devnet) y la [devolución sin cashback](https://explorer.solana.com/tx/5QUPD4C46vbB3SbV6aicwa18mDboMpnPcRfPfBuoitDAVMjjsvvY3xDZqpvooJWpvQwv5E9RLxoqXVSrwRwAmuxE?cluster=devnet). Las tres están finalizadas y carecen de instrucciones de Token-2022.

## Registro, mint y saldos

- El programa `56JhnVS8ZYWpNnio1kz3YpoZTxUPEHxmpy366ZK4tHjk` estaba ejecutable. La cuenta del negocio mantiene **3 clientes, 5 ventas activas y 221 unidades**. Los SKU de prueba `CBK01` y `CBK02` ya no tienen cuentas activas. [Registro en Explorer](https://explorer.solana.com/address/8XDtfPE6AKSKPiKXEFnqnyzhaxs1tAhoU87GGuBFio3S?cluster=devnet)
- El mint **Cashback Cafe WayLearn D1** (`CBK`) tiene **2 decimales**, **1,000,000 CBK** de suministro (100,000,000 unidades base) y las extensiones `MetadataPointer`, `TokenMetadata` y `PermanentDelegate`. La metadata se almacena en el propio mint. [Mint en Explorer](https://explorer.solana.com/address/5T6Uz1o6bdQz6diDvows3TVYFJDUkvxQbWQjMBKZNxzS?cluster=devnet)
- La wallet del negocio es autoridad de emisión, delegado permanente, autoridad del puntero y autoridad de actualización de metadata. La autoridad de congelamiento es `null`. La reserva, cuyo titular es el negocio, concentra el suministro al momento de la consulta. [Reserva en Explorer](https://explorer.solana.com/address/CVjR69U9xNXo2hPDo6UzLceJjMtu3EX6EedcVpairQes?cluster=devnet)
- La reserva pasó de **1,000,000** a **999,997.75** y volvió a **1,000,000 CBK**. La prueba manual reportó **0 CBK** antes de la venta. El historial muestra la creación de la ATA en esa venta y un saldo de **2.25 CBK** al terminar. La devolución dejó **0 CBK**, confirmado por la lectura final. [ATA del cliente en Explorer](https://explorer.solana.com/address/5E3itnsngKENUm6thzkMhHyeWgK911MxeCTjDn2YXRP?cluster=devnet)
- El **5 %** se guardó en la interfaz según la prueba manual. El historial de una venta de 45 con transferencia de 2.25 CBK es coherente con ese valor. El porcentaje se guarda en el navegador.

## Incidencias observadas en Solflare

| Momento | Mensaje reportado y resultado | Alcance de la verificación |
| --- | --- | --- |
| Intento de duplicar `CBK01` | `Unexpected error`. La prueba manual reportó rechazo y saldos sin cambios. | El historial finalizado consultado de `CBK01` solo muestra la venta válida y su devolución. El mensaje no establece la causa del rechazo ni en qué fase ocurrió. |
| Primer intento de devolución | `NetworkError when attempting to fetch resource`. Después se confirmó la devolución y se recuperaron 2.25 CBK. | Se verificó la transacción exitosa. El mensaje no permite identificar el origen del error ni vincularlo a una firma concreta. |

La app ahora da indicaciones de consulta antes de reintentar cuando el detalle recibido es genérico. Conserva el detalle original y el acceso a Explorer cuando se dispone de una firma.
