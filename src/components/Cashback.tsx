import { useEffect, useState, type FormEvent } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { NEGOCIO_INICIAL } from '../config/interfaz';
import { PORCENTAJE_INICIAL, RESERVA_INICIAL, puntosBase } from '../solana/cashback';
import { traducirErrorCashback } from '../solana/erroresCashback';
import {
  crearTokenCashback, guardarConfig, leerConfig, saldoCashback, validarMintCashback, type ConfigCashback,
} from '../solana/lealtad';
import { ErrorConfirmacionPendiente, ErrorTransaccion, enlaceTransaccion, traducir } from '../solana/tx';

const enlaceMint = (mint: string) => 'https://explorer.solana.com/address/' + mint + '?cluster=devnet';

export function Cashback({ onOcupado }: { onOcupado: (valor: boolean) => void }) {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58();

  return <>
    <div className="section-heading"><div><p className="eyebrow">TOKEN-2022 · SPL</p><h2>Cashback del negocio</h2></div></div>
    {wallet
      ? <PanelCashback key={wallet} direccion={wallet} onOcupado={onOcupado} />
      : <section className="panel"><p className="help">Conecta la wallet que es autoridad de tu registro para configurar el cashback.</p></section>}
    <aside className="explanation">
      <strong>Alcance del delegado permanente</strong>
      <p>La wallet del negocio puede transferir o quemar tokens de cualquier cuenta de este mint sin la firma de su titular, incluso fuera de una devolución. El titular no puede revocar ese permiso desde su cuenta de token.</p>
      <p>En una devolución, la app usa la wallet indicada, el importe actual de la venta y el porcentaje vigente. Solo recupera hasta el saldo disponible en la cuenta asociada de esa wallet. El registro no guarda el beneficiario ni cuánto cashback recibió.</p>
    </aside>
  </>;
}

function PanelCashback({ direccion, onOcupado }: { direccion: string; onOcupado: (valor: boolean) => void }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const [config, setConfig] = useState(() => leerConfig(direccion));
  const [negocio, setNegocio] = useState(NEGOCIO_INICIAL);
  const [simbolo, setSimbolo] = useState('CBK');
  const [mintExistente, setMintExistente] = useState('');
  const [porcentaje, setPorcentaje] = useState(() => String(config?.porcentaje ?? PORCENTAJE_INICIAL));
  const [reserva, setReserva] = useState<string | null>(null);
  const [errorReserva, setErrorReserva] = useState('');
  const [fase, setFase] = useState('');
  const [firma, setFirma] = useState('');
  const [firmaError, setFirmaError] = useState('');
  const [error, setError] = useState('');
  const [estadoConfig, setEstadoConfig] = useState('');
  const [consulta, setConsulta] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [saldoConsulta, setSaldoConsulta] = useState<string | null>(null);
  const [errorConsulta, setErrorConsulta] = useState('');
  const mint = config?.mint;
  const ocupado = fase !== '';

  useEffect(() => {
    let activo = true;
    setReserva(null);
    setErrorReserva('');
    if (mint) saldoCashback(connection, mint, direccion)
      .then((saldo) => { if (activo) setReserva(saldo); })
      .catch((e: unknown) => { if (activo) setErrorReserva(traducir(e)); });
    return () => { activo = false; };
  }, [connection, direccion, mint]);

  function actualizar(nueva: ConfigCashback | null): boolean {
    if (!guardarConfig(direccion, nueva)) {
      setError('El navegador impidió guardar la configuración. Si creaste un token, copia su mint para recuperarlo después.');
      return false;
    }
    setConfig(nueva);
    setPorcentaje(String(nueva?.porcentaje ?? PORCENTAJE_INICIAL));
    return true;
  }

  async function crear(evento: FormEvent) {
    evento.preventDefault();
    setFase('Preparando token…');
    setError('');
    setFirma('');
    setFirmaError('');
    setEstadoConfig('');
    onOcupado(true);
    try {
      const resultado = await crearTokenCashback(wallet, connection, negocio, simbolo, {
        onEstado: (estado) => setFase(estado === 'firma' ? 'Revisa la solicitud en tu wallet…' : 'Esperando confirmación de la red…'),
      });
      setFirma(resultado.firma);
      setMintExistente(resultado.mint);
      actualizar({ mint: resultado.mint, porcentaje: PORCENTAJE_INICIAL });
    } catch (e) {
      setError(traducirErrorCashback(e, 'creacion'));
      if (e instanceof ErrorConfirmacionPendiente || e instanceof ErrorTransaccion) setFirmaError(e.firma);
    } finally {
      onOcupado(false);
      setFase('');
    }
  }

  async function usarMint(evento: FormEvent) {
    evento.preventDefault();
    if (!wallet.publicKey) return;
    setFase('Verificando el mint…');
    setError('');
    setFirmaError('');
    setEstadoConfig('');
    try {
      const verificado = await validarMintCashback(connection, mintExistente, wallet.publicKey);
      actualizar({ mint: verificado, porcentaje: PORCENTAJE_INICIAL });
    } catch (e) {
      setError(traducir(e));
    } finally {
      setFase('');
    }
  }

  function guardarPorcentaje(evento: FormEvent) {
    evento.preventDefault();
    if (!config) return;
    setError('');
    setEstadoConfig('');
    try {
      const valor = Number(porcentaje);
      puntosBase(valor);
      if (actualizar({ ...config, porcentaje: valor })) setEstadoConfig('Porcentaje guardado.');
    } catch (e) {
      setError(traducir(e));
    }
  }

  async function consultar(evento: FormEvent) {
    evento.preventDefault();
    if (!mint) return;
    setConsultando(true);
    setSaldoConsulta(null);
    setErrorConsulta('');
    try {
      setSaldoConsulta(await saldoCashback(connection, mint, consulta));
    } catch (e) {
      setErrorConsulta(traducir(e));
    } finally {
      setConsultando(false);
    }
  }

  function cambiarMint() {
    setError('');
    setFirma('');
    setFirmaError('');
    setEstadoConfig('');
    if (actualizar(null)) {
      setSaldoConsulta(null);
      setErrorConsulta('');
    }
  }

  return <div className="two-columns">
    <section className="panel">
      <div className="panel-heading"><h3>Token de cashback</h3></div>
      {config ? <>
        <p className="label">Mint</p>
        <a href={enlaceMint(config.mint)} target="_blank" rel="noreferrer"><code className="address">{config.mint}</code></a>
        <p className="balance">{reserva ?? '—'} <span>tokens en reserva</span></p>
        {errorReserva && <p className="notice error" role="alert">{errorReserva}</p>}
        <form onSubmit={guardarPorcentaje}>
          <label>Porcentaje de cashback por compra
            <input type="number" min="0.01" max="100" step="0.01" value={porcentaje} onChange={(e) => { setPorcentaje(e.target.value); setEstadoConfig(''); }} required />
          </label>
          <p className="help">Una compra de 100 regresa {config.porcentaje.toLocaleString('es-MX')} tokens al cliente.</p>
          <button className="button secondary">Guardar porcentaje</button>
        </form>
        <button className="text-button" type="button" disabled={consultando} onClick={cambiarMint}>Configurar otro token</button>
      </> : <>
        <form onSubmit={crear}><fieldset disabled={ocupado}>
          <label>Nombre del negocio<input value={negocio} onChange={(e) => setNegocio(e.target.value)} required /></label>
          <label>Símbolo<input value={simbolo} maxLength={10} onChange={(e) => setSimbolo(e.target.value)} required /></label>
          <p className="help">Crea un token Token-2022 con metadata, 2 decimales y una reserva de {RESERVA_INICIAL.toLocaleString('es-MX')} tokens.</p>
          <button className="button primary">Crear token y reserva</button>
        </fieldset></form>
        <details className="technical-details">
          <summary>Usar un token que ya creaste</summary>
          <form onSubmit={usarMint}><fieldset disabled={ocupado}>
            <label>Dirección del mint<input value={mintExistente} onChange={(e) => setMintExistente(e.target.value)} autoComplete="off" spellCheck={false} required /></label>
            <button className="button secondary">Usar este token</button>
          </fieldset></form>
        </details>
      </>}
      {fase && <p className="notice information" role="status">{fase}</p>}
      {estadoConfig && <p className="notice success" role="status">{estadoConfig}</p>}
      {firma && <p className="notice success" role="status"><strong>Token creado.</strong><br />
        {!config && <><code className="address">{mintExistente}</code><br /></>}
        <a href={enlaceTransaccion(firma)} target="_blank" rel="noreferrer">Ver transacción en Explorer</a>
      </p>}
      {error && <p className="notice error" role="alert">{error}{firmaError && <><br /><a href={enlaceTransaccion(firmaError)} target="_blank" rel="noreferrer">Revisar transacción en Explorer</a></>}</p>}
    </section>
    <section className="panel">
      <div className="panel-heading"><h3>Saldo de un cliente</h3><span className="small-note">Sin firma</span></div>
      <form onSubmit={consultar}><fieldset disabled={!mint || consultando}>
        <label>Wallet del cliente<input value={consulta} onChange={(e) => { setConsulta(e.target.value); setSaldoConsulta(null); setErrorConsulta(''); }} autoComplete="off" spellCheck={false} required /></label>
        <button className="button">{consultando ? 'Consultando…' : 'Consultar cashback'}</button>
      </fieldset></form>
      {saldoConsulta !== null && <p className="public-balance" role="status">{saldoConsulta} <span>tokens</span></p>}
      {errorConsulta && <p className="notice error" role="alert">{errorConsulta}</p>}
    </section>
  </div>;
}
