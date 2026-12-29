'use client'

import { useState, useTransition } from 'react'
import { formatCurrency } from '@/lib/utils'
import type { DossieExtraido, DossieManual, ItemEskolare, Reajuste2027 } from '@/lib/dossie-veteranas'
import { DriveDocViewer } from './DriveDocViewer'
import { DossieArquivos, type ArquivoDossie } from './DossieArquivos'
import { salvarDossieManual } from '@/app/(dashboard)/contratos/dossie-veteranas/actions'

export interface Lacuna { item: string; situacao: 'ok' | 'ausente' | 'divergente'; detalhe: string; origem: 'banco' | 'pdf' }

export interface DossieEscola {
  escolaId: string
  nome: string
  cnpj: string | null
  cidadeUf: string
  assinado: boolean
  modelo: string
  alunos: number
  valorTotal: number
  valorAnual: number | null
  valorMensalInicial: number | null
  vigenciaInicio: string | null
  vigenciaFim: string | null
  clausulasEspeciais: string | null
  legalNome: string | null
  legalEmail: string | null
  driveContratoUrl: string | null
  outrosDocs: { titulo: string; tipo: string; url: string; assinado: boolean | null }[]
  series: { rotulo: string; qtd: number; kit: string | null }[]
  aditivos: { id: string; titulo: string; resumo: string | null; dataAssinatura: string | null; assinado: boolean; driveUrl: string | null }[]
  arquivos: ArquivoDossie[]
  extraido: DossieExtraido | null
  reajuste2027: Reajuste2027 | null
  manual: Partial<DossieManual> | null
  lacunas: Lacuna[]
  regua: ItemEskolare[]
}

const C = { teal: '#00889e', ink: '#002933', mut: '#64748b', line: '#e2e8f0', bg: '#f8fafc' }
const fData = (iso?: string | null) => (iso ? new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR') : '—')
const idDrive = (u: string | null) => u?.match(/\/d\/([a-zA-Z0-9_-]{10,})/)?.[1] ?? u?.match(/[?&]id=([a-zA-Z0-9_-]{10,})/)?.[1] ?? null
const val = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))

function Pill({ cor, children }: { cor: 'verde' | 'amarelo' | 'vermelho' | 'cinza'; children: React.ReactNode }) {
  const m = { verde: ['#dcfce7', '#166534'], amarelo: ['#fef3c7', '#92400e'], vermelho: ['#fee2e2', '#991b1b'], cinza: ['#f1f5f9', '#475569'] }[cor]
  return <span style={{ fontSize: '.68rem', fontWeight: 700, padding: '.15rem .55rem', borderRadius: 99, background: m[0], color: m[1], whiteSpace: 'nowrap' }}>{children}</span>
}

function Linha({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: '.75rem', padding: '.45rem 0', borderBottom: `1px solid ${C.line}`, fontSize: '.82rem' }}>
      <span style={{ color: C.mut, fontWeight: 600 }}>{k}</span>
      <span style={{ color: C.ink, whiteSpace: 'pre-wrap' }}>{v}</span>
    </div>
  )
}

function BotaoDoc({ url, rotulo }: { url: string | null; rotulo: string }) {
  const id = idDrive(url)
  if (!url) return null
  return (
    <span style={{ display: 'inline-flex', gap: '.5rem' }}>
      <a href={url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '.76rem', fontWeight: 700, color: C.teal }}>{rotulo} ↗</a>
      {id ? <a href={`https://drive.google.com/uc?export=download&id=${id}`} style={{ fontSize: '.76rem', fontWeight: 700, color: C.teal }}>Baixar ⬇</a> : null}
    </span>
  )
}

function Campo({ nome, rotulo, def, tipo = 'text', area = false, dica }: { nome: string; rotulo: string; def: string | number | null | undefined; tipo?: string; area?: boolean; dica?: string }) {
  const estilo = { width: '100%', padding: '.45rem .6rem', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '.82rem', fontFamily: 'inherit' } as const
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '.25rem', fontSize: '.74rem', fontWeight: 600, color: C.mut }}>
      {rotulo}
      {area
        ? <textarea name={nome} defaultValue={def ?? ''} rows={3} style={estilo} />
        : <input name={nome} type={tipo} defaultValue={def ?? ''} style={estilo} step={tipo === 'number' ? 'any' : undefined} />}
      {dica ? <span style={{ fontWeight: 400, color: '#94a3b8' }}>{dica}</span> : null}
    </label>
  )
}

function FormManual({ escolaId, children, rotuloBotao }: { escolaId: string; children: React.ReactNode; rotuloBotao: string }) {
  const [pend, iniciar] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        iniciar(async () => {
          const r = await salvarDossieManual(escolaId, fd)
          setMsg({ ok: r.success, t: r.success ? 'Salvo.' : r.error ?? 'Erro ao salvar.' })
        })
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: '.7rem' }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))', gap: '.7rem' }}>{children}</div>
      <div style={{ display: 'flex', gap: '.7rem', alignItems: 'center' }}>
        <button type="submit" disabled={pend} style={{ padding: '.5rem 1rem', borderRadius: 8, border: 'none', background: C.teal, color: '#fff', fontWeight: 700, fontSize: '.8rem', cursor: pend ? 'wait' : 'pointer' }}>
          {pend ? 'Salvando…' : rotuloBotao}
        </button>
        {msg ? <span style={{ fontSize: '.78rem', color: msg.ok ? '#166534' : '#dc2626' }}>{msg.t}</span> : null}
      </div>
    </form>
  )
}

function Documentos({ e }: { e: DossieEscola }) {
  const docs = e.extraido?.documentos ?? []
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '.5rem', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '.85rem', color: C.ink }}>Contrato</strong>
          {e.driveContratoUrl ? <BotaoDoc url={e.driveContratoUrl} rotulo="Abrir no Drive" /> : <Pill cor="vermelho">Sem contrato vinculado</Pill>}
          {!e.assinado ? <Pill cor="amarelo">Sem assinatura registrada</Pill> : null}
        </div>
        <DriveDocViewer driveUrl={e.driveContratoUrl} titulo={`Contrato ${e.nome}`} />
      </div>
      {docs.length > 0 ? (
        <div style={{ fontSize: '.78rem', color: C.mut }}>
          <b>Documentos lidos:</b>{' '}
          {docs.map((d, i) => (
            <span key={i}>{i ? ' · ' : ''}{d.titulo} ({d.tipo}{d.tem_assinatura_comprovada === false ? ', sem trilha de assinatura' : d.tem_assinatura_comprovada ? ', assinado' : ''})</span>
          ))}
        </div>
      ) : null}
      {e.outrosDocs.length > 0 ? (
        <div style={{ fontSize: '.8rem', color: C.ink, display: 'flex', flexDirection: 'column', gap: '.3rem' }}>
          <b>Outros documentos no Drive</b>
          {e.outrosDocs.map(d => (
            <span key={d.url} style={{ display: 'inline-flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <Pill cor={d.tipo === 'minuta' ? 'amarelo' : 'cinza'}>{d.tipo}</Pill> {d.titulo} <BotaoDoc url={d.url} rotulo="Abrir" />
            </span>
          ))}
        </div>
      ) : null}
      <DossieArquivos escolaId={e.escolaId} escolaNome={e.nome} iniciais={e.arquivos} />
    </div>
  )
}

function Condicoes({ e }: { e: DossieEscola }) {
  const x = e.extraido
  const m = e.manual
  const anos = x?.valores?.por_ano ?? []
  const min = x?.minimo_alunos?.por_ano ?? []
  const reaj = x?.reajuste_anual
  const reajTxt = [reaj?.indice, reaj?.data_base && `data-base ${reaj.data_base}`, reaj?.regra, reaj?.tabela_propria, reaj?.clausula && `(${reaj.clausula})`].filter(Boolean).join(' · ')
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      {!x ? <Pill cor="amarelo">Cláusulas ainda não lidas do PDF — preencha à mão ou peça a leitura</Pill> : <span style={{ fontSize: '.72rem', color: '#94a3b8' }}>Dados lidos do PDF por leitura assistida{x.gerado_em ? ` em ${fData(x.gerado_em)}` : ''}. Confira na aba Documentos antes de usar em negociação.</span>}
      <div>
        <Linha k="Modelo comercial" v={e.modelo} />
        <Linha k="Vigência" v={`${fData(e.vigenciaInicio)} a ${fData(e.vigenciaFim)}`} />
        <Linha k="Alunos no contrato" v={e.alunos || '—'} />
        <Linha k="Mensalidade inicial" v={e.valorMensalInicial ? formatCurrency(e.valorMensalInicial) : '—'} />
        <Linha k="Valor anual (cadastro)" v={e.valorAnual ? formatCurrency(e.valorAnual) : '—'} />
        <Linha k="Valor total do contrato" v={e.valorTotal ? formatCurrency(e.valorTotal) : '—'} />
        {anos.length > 0 ? <Linha k="Valores por ano" v={anos.map(a => `${a.ano}: ${a.valor_mensal ? formatCurrency(a.valor_mensal) + '/mês' : ''}${a.valor_anual ? ' (' + formatCurrency(a.valor_anual) + '/ano)' : ''}${a.valor_por_aluno ? ' · ' + formatCurrency(a.valor_por_aluno) + '/aluno' : ''}`).join('\n')} /> : null}
        {x?.valores?.desconto_progressivo ? <Linha k="Desconto progressivo" v={x.valores.desconto_progressivo} /> : null}
        {min.length > 0 ? <Linha k="Mínimo de alunos" v={min.map(a => `${a.ano}: ${a.minimo}`).join(' · ')} /> : null}
        {x?.minimo_alunos?.tolerancia_flutuacao ? <Linha k="Tolerância de flutuação" v={x.minimo_alunos.tolerancia_flutuacao} /> : null}
        {x?.minimo_alunos?.regra_excedente ? <Linha k="Alunos excedentes" v={x.minimo_alunos.regra_excedente} /> : null}
        <Linha k="Reajuste anual" v={m?.reajuste_anual || reajTxt || 'Não identificado'} />
        <Linha k="Censo de alunos" v={x?.censo?.existe_clausula === false ? 'Sem cláusula de censo' : [x?.censo?.periodicidade_ou_data, x?.censo?.como_funciona, x?.censo?.resultado_censo_2026 && `Resultado 2026: ${x.censo.resultado_censo_2026}`, x?.censo?.clausula && `(${x.censo.clausula})`].filter(Boolean).join(' · ') || 'Não identificado'} />
        {m?.censo_alunos ? <Linha k="Censo registrado" v={`${m.censo_alunos} alunos${m.censo_data ? ' em ' + fData(m.censo_data) : ''}${m.censo_obs ? ' — ' + m.censo_obs : ''}`} /> : null}
        <Linha k="Pagamento" v={[x?.pagamento?.forma, x?.pagamento?.parcelas && `${x.pagamento.parcelas} parcelas`, x?.pagamento?.dia_vencimento && `venc. ${x.pagamento.dia_vencimento}`, x?.pagamento?.juros && `juros ${x.pagamento.juros}`, x?.pagamento?.multa && `multa ${x.pagamento.multa}`].filter(Boolean).join(' · ') || 'Não identificado'} />
        <Linha k="Previsto para 2026" v={x?.devido_em_2026?.valor_previsto_total != null ? `${formatCurrency(x.devido_em_2026.valor_previsto_total)}${x.devido_em_2026.como_calculei ? ' — ' + x.devido_em_2026.como_calculei : ''}` : 'Não calculado'} />
        <Linha k="Pago em 2026" v={m?.valor_pago_2026 != null ? `${formatCurrency(Number(m.valor_pago_2026))}${m.valor_pago_2026_obs ? ' — ' + m.valor_pago_2026_obs : ''}` : 'Ainda não informado'} />
        {x?.comodato_equipamentos ? <Linha k="Comodato / equipamentos" v={x.comodato_equipamentos} /> : null}
        {x?.rescisao_e_multa ? <Linha k="Rescisão e multa" v={x.rescisao_e_multa} /> : null}
        {x?.foro ? <Linha k="Foro" v={x.foro} /> : null}
        {e.clausulasEspeciais ? <Linha k="Cláusulas especiais" v={e.clausulasEspeciais} /> : null}
        {x?.pontos_de_atencao?.length ? <Linha k="Pontos de atenção" v={x.pontos_de_atencao.map(p => '• ' + p).join('\n')} /> : null}
        {e.legalNome ? <Linha k="Representante legal" v={`${e.legalNome}${e.legalEmail ? ' · ' + e.legalEmail : ''}`} /> : null}
      </div>
      <details>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '.8rem', color: C.teal }}>Registrar à mão: reajuste, censo, valor pago em 2026</summary>
        <div style={{ marginTop: '.8rem' }}>
          <FormManual escolaId={e.escolaId} rotuloBotao="Salvar condições">
            <Campo nome="reajuste_anual" rotulo="Reajuste anual (confirmado)" def={m?.reajuste_anual} area />
            <Campo nome="censo_alunos" rotulo="Censo: alunos apurados" def={m?.censo_alunos} tipo="number" />
            <Campo nome="censo_data" rotulo="Data do censo" def={m?.censo_data} tipo="date" />
            <Campo nome="censo_obs" rotulo="Observação do censo" def={m?.censo_obs} area />
            <Campo nome="valor_pago_2026" rotulo="Valor pago em 2026 (R$)" def={m?.valor_pago_2026} tipo="number" dica="Soma do que a escola já pagou no ano." />
            <Campo nome="valor_pago_2026_obs" rotulo="Observação do pagamento" def={m?.valor_pago_2026_obs} area />
            <Campo nome="observacoes" rotulo="Observações gerais" def={m?.observacoes} area />
          </FormManual>
        </div>
      </details>
    </div>
  )
}

function Aditivos({ e }: { e: DossieEscola }) {
  if (e.aditivos.length === 0) return <p style={{ fontSize: '.82rem', color: C.mut }}>Nenhum aditivo cadastrado para esta escola. Use "Anexar na plataforma" (aba Documentos) para subir um aditivo.</p>
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.9rem' }}>
      {e.aditivos.map(a => (
        <div key={a.id} style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: '.8rem 1rem' }}>
          <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '.84rem', color: C.ink }}>{a.titulo}</strong>
            <Pill cor={a.assinado ? 'verde' : 'amarelo'}>{a.assinado ? `Assinado ${fData(a.dataAssinatura)}` : 'Sem assinatura registrada'}</Pill>
            <BotaoDoc url={a.driveUrl} rotulo="Abrir" />
          </div>
          {a.resumo ? <p style={{ margin: '.5rem 0 0', fontSize: '.8rem', color: C.mut }}>{a.resumo}</p> : null}
        </div>
      ))}
    </div>
  )
}

function Lacunas({ e }: { e: DossieEscola }) {
  const ordem = { ausente: 0, divergente: 1, ok: 2 } as const
  const lista = [...e.lacunas].sort((a, b) => ordem[a.situacao] - ordem[b.situacao])
  return (
    <div>
      <p style={{ fontSize: '.78rem', color: C.mut, marginTop: 0 }}>Comparação do contrato com o modelo atual: boleto pela Eskolare, censo, reajuste definido, Kit We Make 2027 e dados cadastrais completos.</p>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.8rem' }}>
        <tbody>
          {lista.map((l, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${C.line}` }}>
              <td style={{ padding: '.5rem .4rem', width: 100 }}><Pill cor={l.situacao === 'ok' ? 'verde' : l.situacao === 'ausente' ? 'vermelho' : 'amarelo'}>{l.situacao === 'ok' ? 'OK' : l.situacao === 'ausente' ? 'Lacuna' : 'Divergente'}</Pill></td>
              <td style={{ padding: '.5rem .4rem', fontWeight: 600, color: C.ink }}>{l.item}</td>
              <td style={{ padding: '.5rem .4rem', color: C.mut }}>{l.detalhe}</td>
              <td style={{ padding: '.5rem .4rem', color: '#94a3b8', width: 70 }}>{l.origem === 'pdf' ? 'PDF' : 'Cadastro'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Eskolare({ e }: { e: DossieEscola }) {
  const m = e.manual
  const obrig = e.regua.filter(i => i.obrigatorio)
  const faltam = obrig.filter(i => !i.ok)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <Pill cor={faltam.length === 0 ? 'verde' : 'amarelo'}>{obrig.length - faltam.length} de {obrig.length} itens obrigatórios completos</Pill>
        <Pill cor="cinza">Status: {m?.esk_status ?? 'pendente'}</Pill>
        {faltam.length ? <span style={{ fontSize: '.76rem', color: C.mut }}>Falta: {faltam.map(f => f.rotulo).join('; ')}</span> : null}
      </div>
      <div>
        {e.regua.map(i => (
          <div key={i.rotulo} style={{ display: 'grid', gridTemplateColumns: '24px 260px 1fr 190px', gap: '.6rem', padding: '.45rem 0', borderBottom: `1px solid ${C.line}`, fontSize: '.8rem', alignItems: 'start' }}>
            <span style={{ color: i.ok ? '#16a34a' : i.obrigatorio ? '#dc2626' : '#d97706', fontWeight: 800 }}>{i.ok ? '✓' : i.obrigatorio ? '✕' : '–'}</span>
            <span style={{ fontWeight: 600, color: C.ink }}>{i.rotulo}{i.obrigatorio ? '' : ' (se houver)'}</span>
            <span style={{ color: i.valor ? C.ink : '#94a3b8' }}>{i.valor ?? 'Falta preencher'}</span>
            <span style={{ color: '#94a3b8', fontSize: '.72rem' }}>{i.origem}</span>
          </div>
        ))}
      </div>
      <div>
        <strong style={{ fontSize: '.8rem', color: C.ink }}>Kits por série (ciclo 2027)</strong>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.78rem', marginTop: '.4rem' }}>
          <tbody>
            {e.series.map(s => (
              <tr key={s.rotulo} style={{ borderBottom: `1px solid ${C.line}` }}>
                <td style={{ padding: '.3rem .4rem', width: 120 }}>{s.rotulo}</td>
                <td style={{ padding: '.3rem .4rem', width: 90 }}>{s.qtd} alunos</td>
                <td style={{ padding: '.3rem .4rem', color: s.kit ? C.ink : '#d97706' }}>{s.kit ?? 'Sem kit mapeado na Eskolare (Fund. II e Médio)'}</td>
              </tr>
            ))}
            {e.series.length === 0 ? <tr><td style={{ padding: '.4rem', color: '#94a3b8' }}>Nenhuma série com alunos lançada.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <details open>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '.8rem', color: C.teal }}>Completar dados para cadastro</summary>
        <div style={{ marginTop: '.8rem' }}>
          <FormManual escolaId={e.escolaId} rotuloBotao="Salvar dados Eskolare">
            <Campo nome="esk_razao_social" rotulo="Razão social" def={m?.esk_razao_social} />
            <Campo nome="esk_nome_plataforma" rotulo="Nome na plataforma" def={m?.esk_nome_plataforma ?? e.nome} />
            <Campo nome="esk_inscricao_estadual" rotulo="Inscrição estadual" def={m?.esk_inscricao_estadual} />
            <Campo nome="esk_contato_nome" rotulo="Contato do portal: nome" def={m?.esk_contato_nome} />
            <Campo nome="esk_contato_email" rotulo="Contato do portal: e-mail" def={m?.esk_contato_email} tipo="email" />
            <Campo nome="esk_contato_telefone" rotulo="Contato do portal: telefone" def={m?.esk_contato_telefone} />
            <Campo nome="esk_financeiro_email" rotulo="Financeiro: e-mail" def={m?.esk_financeiro_email} tipo="email" />
            <Campo nome="esk_financeiro_telefone" rotulo="Financeiro: telefone" def={m?.esk_financeiro_telefone} />
            <Campo nome="esk_recebe_kits" rotulo="Quem recebe os kits" def={m?.esk_recebe_kits} />
            <Campo nome="esk_forma_pagamento" rotulo="Forma de pagamento" def={m?.esk_forma_pagamento} dica="Boleto; Pix se o contrato prever." />
            <Campo nome="esk_parcelas" rotulo="Nº de parcelas" def={m?.esk_parcelas} tipo="number" />
            <Campo nome="esk_primeira_parcela" rotulo="Data da 1ª parcela" def={m?.esk_primeira_parcela} tipo="date" />
            <Campo nome="esk_preco_kit" rotulo="Preço acordado por kit (R$)" def={m?.esk_preco_kit} tipo="number" />
            <label style={{ display: 'flex', flexDirection: 'column', gap: '.25rem', fontSize: '.74rem', fontWeight: 600, color: C.mut }}>
              Status do cadastro
              <select name="esk_status" defaultValue={m?.esk_status ?? 'pendente'} style={{ padding: '.45rem .6rem', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '.82rem' }}>
                <option value="pendente">Pendente</option><option value="pronto">Pronto para cadastrar</option><option value="cadastrado">Cadastrado na Eskolare</option>
              </select>
            </label>
          </FormManual>
        </div>
      </details>
    </div>
  )
}


const COR_REAJ: Record<string, 'verde' | 'amarelo' | 'cinza'> = { ipca: 'amarelo', tabela: 'cinza', fixo: 'amarelo', kit: 'verde', sem_reajuste_2027: 'verde' }

function Reajuste2027Bloco({ e }: { e: DossieEscola }) {
  const r = e.reajuste2027
  if (!r) {
    return (
      <div style={{ margin: '0 0 1rem', padding: '.8rem 1rem', borderRadius: 10, background: '#fee2e2', color: '#991b1b', fontSize: '.82rem' }}>
        <b>Reajuste 2027:</b> nenhuma cláusula de reajuste identificada neste contrato. Confira o PDF.
      </div>
    )
  }
  return (
    <div style={{ margin: '0 0 1rem', padding: '.9rem 1rem', borderRadius: 10, background: '#f4fbfc', border: '1px solid #bde3ea', display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
      <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '.85rem', color: C.ink }}>Reajuste em 2027</strong>
        <Pill cor={COR_REAJ[r.tipo] ?? 'cinza'}>{r.rotulo}</Pill>
        {r.sem_indice ? <Pill cor="vermelho">Sem cláusula de reajuste por índice</Pill> : null}
        <span style={{ fontSize: '.72rem', color: '#94a3b8' }}>{r.clausula}</span>
      </div>
      <div style={{ fontSize: '.84rem', color: C.ink }}>{r.valor}</div>
      <div style={{ fontSize: '.78rem', color: C.mut }}><b>Quando:</b> {r.quando}</div>
      {r.alerta ? <div style={{ fontSize: '.78rem', color: '#92400e', background: '#fef3c7', padding: '.4rem .6rem', borderRadius: 8 }}>{r.alerta}</div> : null}
      {r.obs ? <div style={{ fontSize: '.76rem', color: C.mut }}>{r.obs}</div> : null}
    </div>
  )
}

function ResumoReajuste2027({ escolas }: { escolas: DossieEscola[] }) {
  return (
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 12, background: '#fff', overflow: 'hidden' }}>
      <div style={{ padding: '.8rem 1.1rem', borderBottom: `1px solid ${C.line}`, background: C.bg }}>
        <strong style={{ fontSize: '.88rem', color: C.ink }}>Reajuste em 2027, escola por escola</strong>
        <span style={{ marginLeft: '.6rem', fontSize: '.74rem', color: C.mut }}>conforme cada contrato e aditivo. Abra a escola para ver a cláusula e os alertas.</span>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.78rem' }}>
        <tbody>
          {escolas.map(e => {
            const r = e.reajuste2027
            return (
              <tr key={e.escolaId} style={{ borderBottom: `1px solid ${C.line}`, verticalAlign: 'top' }}>
                <td style={{ padding: '.55rem 1.1rem', fontWeight: 700, color: C.ink, width: 210 }}>{e.nome}</td>
                <td style={{ padding: '.55rem .5rem', width: 190 }}>
                  {r ? <Pill cor={COR_REAJ[r.tipo] ?? 'cinza'}>{r.rotulo}</Pill> : <Pill cor="vermelho">Sem cláusula identificada</Pill>}
                  {r?.sem_indice ? <div style={{ marginTop: '.25rem' }}><Pill cor="vermelho">Sem cláusula de índice</Pill></div> : null}
                </td>
                <td style={{ padding: '.55rem .5rem', color: C.ink }}>{r ? r.valor : '—'}{r?.alerta ? <div style={{ color: '#92400e', marginTop: '.2rem' }}>⚠ {r.alerta}</div> : null}</td>
                <td style={{ padding: '.55rem 1.1rem .55rem .5rem', color: C.mut, width: 230 }}>{r ? r.quando : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

type Aba = 'Documentos' | 'Condições' | 'Aditivos' | 'Lacunas contratuais' | 'Dados Eskolare'

/** Tudo o que ainda impede de subir o acordo de venda desta escola na Eskolare. */
function pendenciasDoAcordo(e: DossieEscola): { texto: string; onde: Aba }[] {
  const p: { texto: string; onde: Aba }[] = []
  for (const i of e.regua.filter(i => i.obrigatorio && !i.ok)) {
    p.push({ texto: i.rotulo === 'CNPJ (dígito válido)' ? 'CNPJ com dígito válido' : i.rotulo, onde: 'Dados Eskolare' })
  }
  const lac = (nome: string) => e.lacunas.find(l => l.origem === 'banco' && l.item.startsWith(nome) && l.situacao !== 'ok')
  if (lac('Alunos por série')) p.push({ texto: 'Alunos por série (censo real): hoje estão todos lançados numa série só', onde: 'Condições' })
  const semKit = e.series.filter(s => !s.kit)
  if (semKit.length) p.push({ texto: `Kit da Eskolare ainda não mapeado para ${semKit.map(s => s.rotulo).join(', ')} (${semKit.reduce((a, s) => a + s.qtd, 0)} alunos)`, onde: 'Dados Eskolare' })
  if (lac('Assinatura comprovada')) p.push({ texto: 'Contrato assinado em PDF: o disponível é minuta ou não tem trilha de assinatura', onde: 'Documentos' })
  if (lac('Contrato anexado')) p.push({ texto: 'Anexar o contrato (PDF) para o acordo', onde: 'Documentos' })
  const semAss = e.aditivos.filter(a => !a.assinado)
  if (semAss.length) p.push({ texto: `Aditivo sem assinatura registrada: ${semAss.map(a => a.titulo).join('; ')}`, onde: 'Aditivos' })
  if (lac('Modelo comercial atual')) p.push({ texto: 'Definir o modelo de 2027: contrato em mensalidade, a migração para o Kit exige aditivo (o total do acordo tem de bater com o valor do contrato)', onde: 'Lacunas contratuais' })
  return p
}

function AcordoPendencias({ e, ir }: { e: DossieEscola; ir: (a: Aba) => void }) {
  const lista = pendenciasDoAcordo(e)
  if (lista.length === 0) {
    return (
      <div style={{ margin: '0 0 1rem', padding: '.8rem 1rem', borderRadius: 10, background: '#dcfce7', color: '#166534', fontSize: '.84rem', fontWeight: 700 }}>
        Acordo de venda: nada pendente. Pronto para subir na Eskolare.
      </div>
    )
  }
  return (
    <div style={{ margin: '0 0 1rem', padding: '.9rem 1rem', borderRadius: 10, background: '#fff7ed', border: '1.5px solid #fb923c' }}>
      <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '.5rem' }}>
        <strong style={{ fontSize: '.85rem', color: '#9a3412' }}>Falta para subir o acordo de venda</strong>
        <Pill cor="amarelo">{lista.length} pendência{lista.length !== 1 ? 's' : ''}</Pill>
      </div>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '.3rem' }}>
        {lista.map((x, i) => (
          <li key={i} style={{ display: 'flex', gap: '.6rem', alignItems: 'baseline', fontSize: '.8rem', color: '#431407' }}>
            <span style={{ color: '#dc2626', fontWeight: 800 }}>✕</span>
            <span style={{ flex: 1 }}>{x.texto}</span>
            <button type="button" onClick={() => ir(x.onde)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '.72rem', fontWeight: 700, color: C.teal, whiteSpace: 'nowrap' }}>
              {x.onde} →
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

const ABAS = ['Documentos', 'Condições', 'Aditivos', 'Lacunas contratuais', 'Dados Eskolare'] as const

export function DossieVeteranasClient({ escolas, tabelaOk }: { escolas: DossieEscola[]; tabelaOk: boolean }) {
  const [aberto, setAberto] = useState<string | null>(null)
  const [aba, setAba] = useState<(typeof ABAS)[number]>('Documentos')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.7rem' }}>
      {!tabelaOk ? (
        <div style={{ padding: '.8rem 1rem', borderRadius: 10, background: '#fef3c7', color: '#92400e', fontSize: '.8rem' }}>
          Os campos preenchidos à mão (censo, pago em 2026, dados Eskolare) só salvam depois de rodar <b>add_dossie_veteranas.sql</b> no Supabase. O resto da página já funciona.
        </div>
      ) : null}
      <ResumoReajuste2027 escolas={escolas} />
      {escolas.map(e => {
        const obrig = e.regua.filter(i => i.obrigatorio)
        const okEsk = obrig.filter(i => i.ok).length
        const lac = e.lacunas.filter(l => l.situacao !== 'ok').length
        const open = aberto === e.escolaId
        return (
          <section key={e.escolaId} style={{ border: `1px solid ${open ? C.teal : C.line}`, borderRadius: 12, background: '#fff', overflow: 'hidden' }}>
            <button type="button" onClick={() => { setAberto(open ? null : e.escolaId); setAba('Documentos') }}
              style={{ width: '100%', textAlign: 'left', cursor: 'pointer', border: 'none', background: open ? '#f4fbfc' : '#fff', padding: '.9rem 1.1rem', display: 'grid', gridTemplateColumns: 'minmax(200px,1.4fr) 110px 150px 100px 130px 110px 120px', gap: '.8rem', alignItems: 'center', fontFamily: 'inherit' }}>
              <span><strong style={{ fontSize: '.9rem', color: C.ink }}>{e.nome}</strong><br /><span style={{ fontSize: '.72rem', color: C.mut }}>{e.cidadeUf}{e.cnpj ? ` · ${e.cnpj}` : ''}</span></span>
              <Pill cor={e.assinado ? 'verde' : 'amarelo'}>{e.assinado ? 'Assinado' : 'Minuta'}</Pill>
              <span style={{ fontSize: '.78rem', color: C.ink }}>{e.vigenciaInicio ? `${e.vigenciaInicio.slice(0, 4)}–${e.vigenciaFim?.slice(0, 4) ?? '?'}` : '—'} · {e.modelo}</span>
              <span style={{ fontSize: '.78rem', color: C.ink }}>{e.alunos} alunos</span>
              <span style={{ fontSize: '.78rem', color: C.ink }}>{e.valorAnual ? `${formatCurrency(e.valorAnual)}/ano` : '—'}</span>
              <Pill cor={lac === 0 ? 'verde' : lac > 4 ? 'vermelho' : 'amarelo'}>{lac} lacuna{lac !== 1 ? 's' : ''}</Pill>
              <Pill cor={okEsk === obrig.length ? 'verde' : 'cinza'}>Eskolare {okEsk}/{obrig.length}</Pill>
            </button>
            {open ? (
              <div style={{ padding: '0 1.1rem 1.2rem' }}>
                <AcordoPendencias e={e} ir={a => setAba(a)} />
                <Reajuste2027Bloco e={e} />
                <div role="tablist" style={{ display: 'flex', gap: '.3rem', borderBottom: `1px solid ${C.line}`, margin: '.2rem 0 1rem', flexWrap: 'wrap' }}>
                  {ABAS.map(a => (
                    <button key={a} type="button" role="tab" aria-selected={aba === a} onClick={() => setAba(a)}
                      style={{ padding: '.55rem .9rem', border: 'none', background: 'none', cursor: 'pointer', fontSize: '.8rem', fontWeight: 700, fontFamily: 'inherit', color: aba === a ? C.teal : C.mut, borderBottom: `2px solid ${aba === a ? C.teal : 'transparent'}` }}>
                      {a}
                    </button>
                  ))}
                </div>
                {aba === 'Documentos' ? <Documentos e={e} /> : null}
                {aba === 'Condições' ? <Condicoes e={e} /> : null}
                {aba === 'Aditivos' ? <Aditivos e={e} /> : null}
                {aba === 'Lacunas contratuais' ? <Lacunas e={e} /> : null}
                {aba === 'Dados Eskolare' ? <Eskolare e={e} /> : null}
              </div>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}
