import Link from 'next/link'
import { createAdminClient } from '@/lib/supabase/admin'
import { calcTotalAlunosContrato, calcValorTotalContrato, SERIES_CONTRATO } from '@/lib/contratos'
import { extraidoDaEscola, KIT_POR_SERIE, reguaEskolare, type DossieManual } from '@/lib/dossie-veteranas'
import { DossieVeteranasClient, type DossieEscola, type Lacuna } from '@/components/contratos/DossieVeteranasClient'
import { getIpcaRef, escolasComReajusteIpca } from '@/lib/ipca-referencia'
import { IpcaCard } from '@/components/contratos/IpcaCard'
import type { ArquivoDossie } from '@/components/contratos/DossieArquivos'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Dossiê escolas veteranas · We Make' }

const MODELO: Record<string, string> = { mensalidade: 'Mensalidade', kit_we_make: 'Kit We Make' }
const dg = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '')

export default async function DossieVeteranasPage() {
  const admin = createAdminClient()
  const ipca = await getIpcaRef()

  const [{ data: contratos }, { data: aditivos }, { data: arquivosRaw }, { data: precads }, manualRes] = await Promise.all([
    admin.from('contratos').select('*').eq('marcado_veterana', true).eq('declinou', false),
    admin.from('contratos_aditivos').select('*').order('data_assinatura', { ascending: false }),
    admin.from('contratos_arquivos').select('id, escola_id, nome, path, tamanho, categoria, created_at').order('created_at', { ascending: false }),
    admin.from('form_precadastro_wemake').select('*'),
    admin.from('dossie_veteranas').select('*'),
  ])
  const tabelaOk = !manualRes.error
  const manualPorEscola = new Map<string, Partial<DossieManual>>((manualRes.data ?? []).map((m: any) => [m.escola_id, m]))

  const ids = (contratos ?? []).map(c => c.escola_id)
  const { data: escolasRaw } = ids.length ? await admin.from('escolas').select('*').in('id', ids) : { data: [] as any[] }
  const escolaPorId = new Map((escolasRaw ?? []).map((e: any) => [e.id, e]))
  const precadPorCnpj = new Map((precads ?? []).map((p: any) => [dg(p.cnpj), p]))

  const escolas: DossieEscola[] = (contratos ?? [])
    .filter(c => escolaPorId.has(c.escola_id))
    .map(c => {
      const e: any = escolaPorId.get(c.escola_id)
      const ext = extraidoDaEscola(c.escola_id)
      const manual = manualPorEscola.get(c.escola_id) ?? null
      const alunos = calcTotalAlunosContrato(c)
      const adits = (aditivos ?? []).filter(a => a.escola_id === c.escola_id)
      const arquivos: ArquivoDossie[] = (arquivosRaw ?? []).filter(a => a.escola_id === c.escola_id).map(a => ({
        id: a.id, nome: a.nome, categoria: a.categoria ?? 'contrato', criadoEm: a.created_at, tamanho: a.tamanho,
        url: admin.storage.from('documentos-oficiais').getPublicUrl(a.path).data.publicUrl,
      }))
      const series = SERIES_CONTRATO.filter(s => (c[s.campo] ?? 0) > 0).map(s => ({
        rotulo: s.label, qtd: c[s.campo] as number, kit: KIT_POR_SERIE[s.campo.replace('_qtd', '')] ?? null,
      }))
      // O link cadastrado no banco às vezes aponta para um aditivo (ex.: Aprender e Viver). Se a leitura achou o contrato original, ele vira o principal.
      const idDe = (u: string | null | undefined) => u?.match(/\/d\/([a-zA-Z0-9_-]{10,})/)?.[1] ?? null
      const docContrato = (ext?.documentos ?? []).find(d => d.tipo === 'contrato' && d.fileId)
      const driveContratoUrl = docContrato?.fileId ? `https://drive.google.com/file/d/${docContrato.fileId}/view` : (c.drive_contrato_url ?? null)
      const idsConhecidos = new Set([idDe(driveContratoUrl), ...adits.map(a => idDe(a.drive_url))])
      const outrosDocs = (ext?.documentos ?? [])
        .filter(d => d.fileId && !idsConhecidos.has(d.fileId))
        .map(d => ({ titulo: d.titulo, tipo: d.tipo, url: `https://drive.google.com/file/d/${d.fileId}/view`, assinado: d.tem_assinatura_comprovada ?? null }))
      const precad = precadPorCnpj.get(dg(e.cnpj)) ?? null
      const regua = reguaEskolare({ escola: e, contrato: c, precad, manual, extraido: ext, totalAlunos: alunos })

      // ── Lacunas que o cadastro já denuncia (independem da leitura do PDF)
      const lac: Lacuna[] = []
      const add = (item: string, situacao: Lacuna['situacao'], detalhe: string) => lac.push({ item, situacao, detalhe, origem: 'banco' })
      if (!c.drive_contrato_url && arquivos.every(a => a.categoria !== 'contrato')) add('Contrato anexado', 'ausente', 'Nenhum contrato vinculado. Anexe o PDF na aba Documentos.')
      if (!c.contrato_assinado || /minuta/i.test(c.clausulas_especiais ?? '')) add('Assinatura comprovada anexada', 'divergente', 'O documento disponível é minuta ou não tem trilha de assinatura.')
      for (const a of adits.filter(a => !a.assinado)) add('Aditivo assinado', 'divergente', `"${a.titulo}" sem assinatura registrada.`)
      if (c.modelo_comercial === 'mensalidade') add('Modelo comercial atual (Kit We Make 2027)', 'divergente', 'Contrato em mensalidade. A migração para o Kit We Make precisa de aditivo.')
      const maior = Math.max(0, ...SERIES_CONTRATO.map(s => c[s.campo] ?? 0))
      if (alunos >= 40 && maior / alunos > 0.85) add('Alunos por série', 'ausente', `${maior} dos ${alunos} alunos estão lançados em uma série só. Falta o censo por série para montar os kits.`)
      if (!c.vigencia_inicio || !c.vigencia_fim) add('Vigência cadastrada', 'ausente', 'Datas de vigência não cadastradas.')
      const faltam = regua.filter(i => i.obrigatorio && !i.ok).length
      if (faltam) add('Dados para cadastro na Eskolare', 'ausente', `${faltam} item(ns) obrigatório(s) incompleto(s). Veja a aba Dados Eskolare.`)
      // ── Lacunas apontadas na leitura do PDF (substituem o mesmo item do cadastro quando coincidem)
      for (const l of ext?.lacunas_vs_modelo_atual ?? []) {
        lac.push({ item: l.item, situacao: (['ok', 'ausente', 'divergente'].includes(l.situacao) ? l.situacao : 'divergente') as Lacuna['situacao'], detalhe: l.detalhe ?? '', origem: 'pdf' })
      }

      return {
        escolaId: c.escola_id,
        nome: e.nome,
        cnpj: e.cnpj,
        cidadeUf: [e.cidade, e.estado].filter(Boolean).join('/'),
        assinado: !!c.contrato_assinado,
        modelo: MODELO[c.modelo_comercial as string] ?? 'Sem modelo',
        alunos,
        valorTotal: c.valor_total ?? calcValorTotalContrato(c),
        valorAnual: c.valor_anual ?? null,
        valorMensalInicial: c.valor_mensal_inicial ?? null,
        vigenciaInicio: c.vigencia_inicio,
        vigenciaFim: c.vigencia_fim,
        clausulasEspeciais: c.clausulas_especiais ?? null,
        legalNome: c.legal_nome ?? null,
        legalEmail: c.legal_email ?? null,
        driveContratoUrl,
        outrosDocs,
        series,
        aditivos: adits.map(a => ({ id: a.id, titulo: a.titulo, resumo: a.resumo, dataAssinatura: a.data_assinatura, assinado: a.assinado, driveUrl: a.drive_url })),
        arquivos,
        extraido: ext,
        reajuste2027: ext?.reajuste_2027 ?? null,
        manual,
        lacunas: lac,
        regua,
      } satisfies DossieEscola
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  const comLacuna = escolas.filter(e => e.lacunas.some(l => l.situacao !== 'ok')).length
  const eskProntas = escolas.filter(e => e.regua.filter(i => i.obrigatorio).every(i => i.ok)).length

  return (
    <section aria-label="Dossiê das escolas veteranas">
      <div style={{ marginBottom: '1rem' }}>
        <Link href="/contratos/dados" style={{ fontSize: '.8rem', color: '#00889e', fontWeight: 600 }}>← Dados dos contratos</Link>
      </div>
      <p className="ac-sec-lead">
        {escolas.length} escolas veteranas, cada uma com o contrato, os aditivos, as condições acordadas (reajuste, censo, valores), as lacunas
        em relação ao nosso modelo atual e os dados que a Eskolare pede para abrir o acordo. {comLacuna} têm lacunas contratuais;{' '}
        {eskProntas} já estão com o cadastro Eskolare completo. Clique numa escola para abrir o dossiê.
      </p>
      <div style={{ marginBottom: '1rem' }}><IpcaCard ipca={ipca} escolas={escolasComReajusteIpca()} /></div>
      <DossieVeteranasClient escolas={escolas} tabelaOk={tabelaOk} />
    </section>
  )
}
