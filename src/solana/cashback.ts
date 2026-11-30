import { PublicKey, SystemProgram, type TransactionInstruction } from '@solana/web3.js';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID, ExtensionType, LENGTH_SIZE, TOKEN_2022_PROGRAM_ID, TYPE_SIZE,
  createAssociatedTokenAccountIdempotentInstruction, createInitializeMetadataPointerInstruction,
  createInitializeMintInstruction, createInitializePermanentDelegateInstruction,
  createMintToCheckedInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync,
  getMintLen,
} from '@solana/spl-token';
import { createInitializeInstruction, pack, type TokenMetadata } from '@solana/spl-token-metadata';

export const DECIMALES = 2;
export const RESERVA_INICIAL = 1_000_000;
export const PORCENTAJE_INICIAL = 5;
const UNIDADES_POR_TOKEN = 10 ** DECIMALES;

export function puntosBase(porcentaje: number): number {
  const puntos = Math.round(porcentaje * 100);
  if (puntos < 1 || puntos > 10_000 || porcentaje !== puntos / 100) {
    throw new Error('El porcentaje de cashback debe estar entre 0.01 y 100 y tener hasta dos decimales.');
  }
  return puntos;
}

export function cashbackBase(monto: number, porcentaje: number): bigint {
  // La división entera redondea hacia abajo sin error de coma flotante.
  return BigInt(monto) * BigInt(puntosBase(porcentaje)) * BigInt(UNIDADES_POR_TOKEN) / 10_000n;
}

export function aTokens(base: bigint): string {
  const unidades = BigInt(UNIDADES_POR_TOKEN);
  const entero = (base / unidades).toLocaleString('es-MX');
  const fraccion = (base % unidades).toString().padStart(DECIMALES, '0').replace(/0+$/, '');
  return fraccion ? entero + '.' + fraccion : entero;
}

export const ata = (mint: PublicKey, owner: PublicKey) =>
  getAssociatedTokenAddressSync(mint, owner, false, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID);

export function metadataDe(mint: PublicKey, negocio: PublicKey, nombre: string, simbolo: string): TokenMetadata {
  return { mint, updateAuthority: negocio, name: nombre, symbol: simbolo, uri: '', additionalMetadata: [] };
}

export function tamanoMint(metadata: TokenMetadata) {
  const mintLen = getMintLen([ExtensionType.MetadataPointer, ExtensionType.PermanentDelegate]);
  return { mintLen, totalLen: mintLen + TYPE_SIZE + LENGTH_SIZE + pack(metadata).length };
}

export function ixsCrearToken(negocio: PublicKey, mint: PublicKey, metadata: TokenMetadata, lamports: number): TransactionInstruction[] {
  const { mintLen } = tamanoMint(metadata);
  const reserva = ata(mint, negocio);
  return [
    SystemProgram.createAccount({ fromPubkey: negocio, newAccountPubkey: mint, space: mintLen, lamports, programId: TOKEN_2022_PROGRAM_ID }),
    createInitializeMetadataPointerInstruction(mint, negocio, mint, TOKEN_2022_PROGRAM_ID),
    createInitializePermanentDelegateInstruction(mint, negocio, TOKEN_2022_PROGRAM_ID),
    createInitializeMintInstruction(mint, DECIMALES, negocio, null, TOKEN_2022_PROGRAM_ID),
    createInitializeInstruction({
      programId: TOKEN_2022_PROGRAM_ID, metadata: mint, updateAuthority: negocio, mint, mintAuthority: negocio,
      name: metadata.name, symbol: metadata.symbol, uri: metadata.uri,
    }),
    createAssociatedTokenAccountIdempotentInstruction(negocio, reserva, negocio, mint, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID),
    createMintToCheckedInstruction(mint, reserva, negocio, BigInt(RESERVA_INICIAL * UNIDADES_POR_TOKEN), DECIMALES, [], TOKEN_2022_PROGRAM_ID),
  ];
}

export function ixsCashback(negocio: PublicKey, mint: PublicKey, cliente: PublicKey, cantidad: bigint): TransactionInstruction[] {
  const destino = ata(mint, cliente);
  return [
    createAssociatedTokenAccountIdempotentInstruction(negocio, destino, cliente, mint, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID),
    createTransferCheckedInstruction(ata(mint, negocio), mint, destino, negocio, cantidad, DECIMALES, [], TOKEN_2022_PROGRAM_ID),
  ];
}

export function ixRecuperar(negocio: PublicKey, mint: PublicKey, cliente: PublicKey, cantidad: bigint): TransactionInstruction {
  return createTransferCheckedInstruction(ata(mint, cliente), mint, ata(mint, negocio), negocio, cantidad, DECIMALES, [], TOKEN_2022_PROGRAM_ID);
}
