import extraidoJson from '@/data/dossie-veteranas.json'

/** Expectativa de mercado para o IPCA (Boletim Focus, Banco Central). Mediana de todos os respondentes. */
export interface IpcaRef {
  dataFocus: string // AAAA-MM-DD da coleta
  ano2026: number
  ano2027: number
  ano2028: number | null
  min2027: number | null
  max2027: number | null
  respondentes2027: number | null
  fonte: 'bcb' | 'copia'
}

// Última leitura conferida na API oficial (Focus de 24/12/2026, divulgado em 28/12). Só entra se o BC estiver fora do ar.
const COPIA: IpcaRef = { dataFocus: '2026-12-24', ano2026: 5.2133, ano2027: 5.3818, ano2028: 4.0952, min2027: 3.5046, max2027: 6.4797, respondentes2027: 151, fonte: 'copia' }

const URL_BCB = 'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais'

export async function getIpcaRef(): Promise<IpcaRef> {
  try {
    const q = `?%24top=12&%24format=json&%24select=Data,DataReferencia,Mediana,Minimo,Maximo,numeroRespondentes&%24filter=Indicador%20eq%20'IPCA'%20and%20baseCalculo%20eq%200&%24orderby=Data%20desc`
    const res = await fetch(URL_BCB + q, { next: { revalidate: 6 * 3600 } })
    if (!res.ok) return COPIA
    const rows: { Data: string; DataReferencia: string; Mediana: number; Minimo: number; Maximo: number; numeroRespondentes: number }[] = (await res.json()).value ?? []
    if (!rows.length) return COPIA
    const ultima = rows[0].Data
    const linha = (ano: string) => rows.find(r => r.Data === ultima && r.DataReferencia === ano)
    const a26 = linha('2026'), a27 = linha('2027'), a28 = linha('2028')
    if (!a27) return COPIA
    return {
      dataFocus: ultima, ano2026: a26?.Mediana ?? COPIA.ano2026, ano2027: a27.Mediana, ano2028: a28?.Mediana ?? null,
      min2027: a27.Minimo, max2027: a27.Maximo, respondentes2027: a27.numeroRespondentes, fonte: 'bcb',
    }
  } catch {
    return COPIA
  }
}

/** Escolas cujo reajuste de 2027 é por IPCA, com a parcela mínima de hoje (do contrato). */
export function escolasComReajusteIpca(): { nome: string; parcelaHoje: number }[] {
  const out: { nome: string; parcelaHoje: number }[] = []
  for (const e of Object.values(extraidoJson as unknown as Record<string, any>)) {
    if (e.reajuste_2027?.tipo !== 'ipca') continue
    const parcela = (e.valores?.por_ano ?? []).find((a: any) => a.ano === 2026)?.valor_mensal
    if (!parcela) continue
    out.push({ nome: String(e.escola).split(' - ')[0].replace(/\s*\(.*\)/, ''), parcelaHoje: parcela })
  }
  return out.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
