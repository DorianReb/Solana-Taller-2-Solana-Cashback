# Taller 2 · Cashback con Token-2022 en Solana

Aplicación de registro de ventas de Solana Engineering Track Advanced. Registra clientes y ventas en **Devnet** y entrega cashback en el token **Cashback Cafe WayLearn D1** (`CBK`). La venta y la transferencia de recompensa se confirman en una sola transacción. La devolución puede recuperar la recompensa en la misma transacción que cierra la venta.

## Instalación

Necesitas Node.js **22.12 o superior y menor que 25**, npm y Solflare en el navegador. Para las operaciones con firma, conecta la wallet que es autoridad del registro y asegúrate de que tenga SOL de prueba en Devnet.

```powershell
git clone https://github.com/DorianReb/Solana-Taller-2-Solana-Cashback.git
Set-Location -LiteralPath '.\Solana-Taller-2-Solana-Cashback'
npm.cmd install
npm.cmd run dev -- --host localhost --port 5174 --strictPort
```

Abre `http://localhost:5174` en una pestaña normal con Solflare. Comprueba que aparezca **Devnet verificada**. El repositorio incluye el IDL y el cliente Codama del despliegue `56JhnVS8ZYWpNnio1kz3YpoZTxUPEHxmpy366ZK4tHjk`. El RPC público de Devnet viene configurado por defecto. Para usar otro RPC de Devnet, toma `.env.example` como referencia para tu `.env.local`.

## Funcionamiento

1. En **Registro de ventas**, consulta **Cafe WayLearn D1** con la dirección pública de su autoridad. La aplicación permite consultar el registro, crear registros y clientes, registrar ventas, corregir importes y hacer devoluciones.
2. En **Cashback**, puedes crear un mint de prueba o reutilizar uno compatible de la wallet conectada. La creación prepara un mint Token-2022 con **2 decimales** y **1,000,000 CBK** en la cuenta asociada (ATA) del negocio. Incluye `MetadataPointer`, `TokenMetadata` y `PermanentDelegate`. La wallet del negocio controla la emisión y es el delegado permanente. La autoridad de congelamiento es `null`.
3. **Registrar venta** acepta una wallet de recompensa opcional. Con el **5 %** inicial, una venta de **45** genera **2.25 CBK**. La transacción ejecuta la instrucción del registro, crea la ATA del cliente de forma idempotente y transfiere el cashback desde la reserva con `TransferChecked`.
4. **Devolución** acepta la wallet que recibió la recompensa. La aplicación lee el importe antes de cerrar la cuenta de venta y transfiere a la reserva hasta el menor valor entre el cashback recalculado y el saldo de la ATA indicada. Si el saldo es cero, la devolución cierra la venta sin movimiento de CBK. Con el campo vacío, venta y devolución conservan el flujo original.

El mint y el porcentaje se guardan por wallet en el almacenamiento local del navegador. El registro guarda el importe de la venta. La app calcula la recuperación con el importe y porcentaje vigentes y la wallet indicada, porque el registro no guarda el beneficiario ni cuánto recibió originalmente. `PermanentDelegate` puede transferir o quemar tokens de cualquier cuenta de ese mint sin la firma del titular, incluso fuera de una devolución. [Documentación oficial de Solana](https://solana.com/docs/tokens/extensions/permanent-delegate)

## Verificación y evidencias en Devnet

```powershell
npm.cmd run comprobar:idl
npm.cmd run verificar
```

La verificación ejecuta TypeScript, las pruebas automatizadas y el build. La prueba opcional de LiteSVM quedó sin ejecutar en Windows x64 porque `litesvm@1.6.2` carece de binario nativo para esa plataforma. [Metadatos de LiteSVM](https://registry.npmjs.org/litesvm/1.6.2)

Las pruebas manuales con Solflare del **29 de noviembre de 2026** confirmaron la creación del mint, la venta `CBK01` de 45 con recompensa de **2.25 CBK**, la devolución de esa recompensa y el flujo de venta, corrección y devolución de `CBK02` sin cashback. La lectura final confirmó **3 clientes, 5 ventas activas y 221 unidades**, con **1,000,000 CBK** en la reserva y **0 CBK** en la cuenta del cliente.

- [Guía de pruebas manuales](./docs/PRUEBAS-MANUALES.md#taller-2-cashback-en-devnet)
- [Evidencias de Devnet, firmas y errores observados](./evidencias/taller-2-cashback/README.md)
- [Datos verificados mediante RPC](./evidencias/taller-2-cashback/devnet-rpc.json)

## Estructura

| Ruta | Contenido |
| --- | --- |
| `src/components/` | Vistas de conexión, registro de ventas y cashback. |
| `src/solana/cashback.ts` | Construcción de instrucciones de Token-2022. |
| `src/solana/lealtad.ts` | Composición de transacciones con Codama, validación de Devnet y envío con la wallet. |
| `programa/`, `idl.json`, `clients/js/src/generated/` | Programa de registro, contrato de su interfaz y cliente generado. |
| `evidencias/taller-2-cashback/` | Informe manual y verificación del historial y el estado final de Devnet. |
