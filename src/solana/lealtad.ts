import { Keypair, PublicKey, Transaction, type Connection, type TransactionInstruction } from '@solana/web3.js';
import {
  ExtensionType, TOKEN_2022_PROGRAM_ID, TokenAccountNotFoundError,
  getAccount, getExtensionTypes, getMetadataPointerState, getMint, getPermanentDelegate,
} from '@solana/spl-token';
import { address, createNoopSigner, createSolanaRpc } from '@solana/kit';
import { fetchMaybeVenta, getHacerDevolucionInstruction, getRegistrarVentaInstruction } from '../../clients/js/src/generated';
import { cadena } from './pdas';
import { aWeb3, confirmarEnvio, type OpcionesEnvio, type WalletFirma } from './tx';
import { comprobarDevnet, comprobarPrograma } from './seguridad';
import { descripcionValida, idValido, montoValido, negocioValido, skuValido, texto } from './validaciones';
import { DECIMALES, aTokens, ata, cashbackBase, ixRecuperar, ixsCashback, ixsCrearToken, metadataDe, puntosBase, tamanoMint } from './cashback';

export type ConfigCashback = { mint: string; porcentaje: number };

const clave = (wallet: string) => 'cashback:' + wallet;

export function leerConfig(wallet: string): ConfigCashback | null {
  try {
    const guardado = localStorage.getItem(clave(wallet));
    if (!guardado) return null;
    const config: Partial<ConfigCashback> | null = JSON.parse(guardado);
    if (typeof config?.mint !== 'string' || typeof config.porcentaje !== 'number') return null;
    puntosBase(config.porcentaje);
    return { mint: publica(config.mint, 'El mint').toBase58(), porcentaje: config.porcentaje };
  } catch {
    return null;
  }
}

export function guardarConfig(wallet: string, config: ConfigCashback | null): boolean {
  try {
    if (config) localStorage.setItem(clave(wallet), JSON.stringify(config));
    else localStorage.removeItem(clave(wallet));
    return true;
  } catch {
    return false;
  }
}

function publica(valor: string, etiqueta: string): PublicKey {
  try {
    return new PublicKey(valor.trim());
  } catch {
    throw new Error(etiqueta + ' no es una dirección válida de Solana.');
  }
}

function beneficiario(valor: string, negocio: PublicKey): PublicKey {
  const cliente = publica(valor, 'La wallet de recompensa');
  if (!PublicKey.isOnCurve(cliente.toBytes())) throw new Error('Indica la dirección pública de la wallet del cliente.');
  if (cliente.equals(negocio)) throw new Error('La recompensa debe usar una wallet distinta de la del negocio.');
  return cliente;
}

async function mintCompatible(connection: Connection, valor: string, negocio: PublicKey): Promise<PublicKey> {
  const mint = publica(valor, 'El mint');
  const datos = await getMint(connection, mint, 'confirmed', TOKEN_2022_PROGRAM_ID);
  const extensiones = getExtensionTypes(datos.tlvData);
  const esperadas = [ExtensionType.MetadataPointer, ExtensionType.TokenMetadata, ExtensionType.PermanentDelegate];
  if (!datos.isInitialized || datos.decimals !== DECIMALES || datos.freezeAuthority !== null
    || !datos.mintAuthority?.equals(negocio) || !getPermanentDelegate(datos)?.delegate.equals(negocio)
    || !getMetadataPointerState(datos)?.metadataAddress?.equals(mint)
    || extensiones.length !== esperadas.length || !esperadas.every((extension) => extensiones.includes(extension))) {
    throw new Error('Usa un mint de cashback de esta wallet con 2 decimales, metadata propia y delegado permanente.');
  }
  return mint;
}

export async function validarMintCashback(connection: Connection, valor: string, negocio: PublicKey): Promise<string> {
  await comprobarDevnet(connection);
  return (await mintCompatible(connection, valor, negocio)).toBase58();
}

async function enviarTx(
  ixs: TransactionInstruction[], wallet: WalletFirma, connection: Connection,
  opciones: OpcionesEnvio = {}, firmantes: Keypair[] = [],
) {
  if (!wallet.publicKey) throw new Error('Conecta tu wallet primero.');
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: wallet.publicKey, blockhash, lastValidBlockHeight }).add(...ixs);
  opciones.onEstado?.('firma');
  const firma = await wallet.sendTransaction(tx, connection, { signers: firmantes, preflightCommitment: 'confirmed' });
  opciones.onEstado?.('confirmacion');
  return confirmarEnvio(connection, { signature: firma, blockhash, lastValidBlockHeight });
}

async function saldoBase(connection: Connection, mint: PublicKey, owner: PublicKey): Promise<bigint> {
  try {
    return (await getAccount(connection, ata(mint, owner), 'confirmed', TOKEN_2022_PROGRAM_ID)).amount;
  } catch (error) {
    if (error instanceof TokenAccountNotFoundError) return 0n;
    throw error;
  }
}

export async function saldoCashback(connection: Connection, mint: string, wallet: string): Promise<string> {
  const owner = publica(wallet, 'La wallet');
  if (!PublicKey.isOnCurve(owner.toBytes())) throw new Error('Indica una dirección pública de wallet.');
  await comprobarDevnet(connection);
  return aTokens(await saldoBase(connection, publica(mint, 'El mint'), owner));
}

export async function crearTokenCashback(wallet: WalletFirma, connection: Connection, nombreNegocio: string, simbolo: string, opciones?: OpcionesEnvio) {
  const negocio = wallet.publicKey;
  if (!negocio) throw new Error('Conecta tu wallet primero.');
  await comprobarPrograma(connection);
  const mint = Keypair.generate();
  const metadata = metadataDe(mint.publicKey, negocio, 'Cashback ' + negocioValido(nombreNegocio), texto(simbolo, 'El símbolo', 10));
  const renta = await connection.getMinimumBalanceForRentExemption(tamanoMint(metadata).totalLen, 'confirmed');
  const firma = await enviarTx(ixsCrearToken(negocio, mint.publicKey, metadata, renta), wallet, connection, opciones, [mint]);
  return { firma, mint: mint.publicKey.toBase58() };
}

export async function registrarVentaConCashback(
  wallet: WalletFirma, connection: Connection, config: ConfigCashback,
  nombreNegocio: string, idCliente: number, sku: string, descripcion: string, monto: number, destino: string,
  opciones?: OpcionesEnvio,
) {
  const negocio = wallet.publicKey;
  if (!negocio) throw new Error('Conecta tu wallet primero.');
  nombreNegocio = negocioValido(nombreNegocio);
  idCliente = idValido(idCliente);
  sku = skuValido(sku);
  descripcion = descripcionValida(descripcion);
  monto = montoValido(monto);
  const cliente = beneficiario(destino, negocio);
  const cantidad = cashbackBase(monto, config.porcentaje);
  if (cantidad === 0n) throw new Error('El importe es muy bajo para generar cashback con ese porcentaje.');

  await comprobarPrograma(connection);
  const mint = await mintCompatible(connection, config.mint, negocio);
  if (await saldoBase(connection, mint, negocio) < cantidad) throw new Error('La reserva de cashback no alcanza para esta venta.');

  const owner = createNoopSigner(address(negocio.toBase58()));
  const cuentas = cadena(nombreNegocio, owner.address, idCliente, sku);
  const ix = aWeb3(getRegistrarVentaInstruction({ owner, ...cuentas, idCliente, sku, descripcion, monto }));
  const firma = await enviarTx([ix, ...ixsCashback(negocio, mint, cliente, cantidad)], wallet, connection, opciones);
  return { firma, cashback: aTokens(cantidad) };
}

export async function hacerDevolucionConCashback(
  wallet: WalletFirma, connection: Connection, config: ConfigCashback,
  nombreNegocio: string, idCliente: number, sku: string, destino: string, opciones?: OpcionesEnvio,
) {
  const negocio = wallet.publicKey;
  if (!negocio) throw new Error('Conecta tu wallet primero.');
  nombreNegocio = negocioValido(nombreNegocio);
  idCliente = idValido(idCliente);
  sku = skuValido(sku);
  const cliente = beneficiario(destino, negocio);
  const owner = createNoopSigner(address(negocio.toBase58()));
  const cuentas = cadena(nombreNegocio, owner.address, idCliente, sku);

  await comprobarPrograma(connection);
  const mint = await mintCompatible(connection, config.mint, negocio);
  const rpc = createSolanaRpc(connection.rpcEndpoint);
  const venta = await fetchMaybeVenta(rpc, cuentas.venta, { commitment: 'confirmed' });
  if (!venta.exists) throw new Error('Esa venta no existe o ya fue devuelta.');
  const calculado = cashbackBase(venta.data.monto, config.porcentaje);
  const disponible = await saldoBase(connection, mint, cliente);
  const recuperar = calculado < disponible ? calculado : disponible;

  const ixs = [aWeb3(getHacerDevolucionInstruction({ owner, ...cuentas, idCliente, sku }))];
  if (recuperar > 0n) ixs.push(ixRecuperar(negocio, mint, cliente, recuperar));
  const firma = await enviarTx(ixs, wallet, connection, opciones);
  return { firma, recuperado: aTokens(recuperar) };
}
