import type { IpcaRef } from '@/lib/ipca-referencia'

const pct = (n: number) => `${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBr = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR')

/** Cartão de referência: expectativa de IPCA do mercado (Focus/BC) e efeito nos contratos reajustados por IPCA. */
export function IpcaCard({ ipca, escolas }: { ipca: IpcaRef; escolas: { nome: string; parcelaHoje: number }[] }) {
  return (
    <div style={{ background: '#fff', border: '1.5px solid #0369a1', borderRadius: 16, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,41,51,.06)' }}>
      <div style={{ padding: '1rem 1.5rem', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'baseline' }}>
        <div>
          <div style={{ fontSize: '.95rem', fontWeight: 800, color: '#002933' }}>Referência de IPCA</div>
          <div style={{ fontSize: '.74rem', color: '#64748b' }}>
            Expectativa do mercado, mediana do Boletim Focus (Banco Central) de {dataBr(ipca.dataFocus)}
            {ipca.fonte === 'copia' ? ' · valor guardado, o Banco Central não respondeu agora' : ''}.
          </div>
        </div>
        <a href="https://www.bcb.gov.br/publicacoes/focus" target="_blank" rel="noopener noreferrer" style={{ fontSize: '.74rem', fontWeight: 700, color: '#0369a1', textDecoration: 'none' }}>Ver o Focus ↗</a>
      </div>
      <div style={{ padding: '1.1rem 1.5rem', display: 'flex', flexWrap: 'wrap', gap: '1.6rem', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: '.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.07em', color: '#0369a1' }}>IPCA esperado para 2027</div>
          <div style={{ fontFamily: 'var(--font-cormorant,serif)', fontWeight: 800, fontSize: '2.4rem', lineHeight: 1.05, color: '#002933' }}>{pct(ipca.ano2027)}</div>
          {ipca.min2027 != null && ipca.max2027 != null ? (
            <div style={{ fontSize: '.72rem', color: '#64748b', marginTop: '.2rem' }}>
              Faixa das projeções: {pct(ipca.min2027)} a {pct(ipca.max2027)}{ipca.respondentes2027 ? ` · ${ipca.respondentes2027} instituições` : ''}
            </div>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: '1.2rem' }}>
          <div>
            <div style={{ fontSize: '.66rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>2026 (fecha agora)</div>
            <div style={{ fontWeight: 800, fontSize: '1.3rem', color: '#002933' }}>{pct(ipca.ano2026)}</div>
          </div>
          {ipca.ano2028 != null ? (
            <div>
              <div style={{ fontSize: '.66rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>2028</div>
              <div style={{ fontWeight: 800, fontSize: '1.3rem', color: '#002933' }}>{pct(ipca.ano2028)}</div>
            </div>
          ) : null}
        </div>
        <div style={{ flex: 1, minWidth: 300, fontSize: '.78rem', color: '#334155', lineHeight: 1.5 }}>
          <b>Como usar nos contratos:</b> os reajustes de janeiro e fevereiro de 2027 (CESE, CEA e Educar) correm sobre o IPCA acumulado em 12 meses, que se aproxima do fechamento de 2026 ({pct(ipca.ano2026)}), e não da previsão de 2027. Os contratos não fixam o período de apuração; o número final vem do IBGE. A previsão de 2027 serve para os reajustes de 2028 (Journey, ACR, Paz e Aprender e Viver).
        </div>
      </div>
      {escolas.length > 0 ? (
        <div style={{ padding: '0 1.5rem 1.2rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.78rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '.4rem 0' }}>Escola reajustada por IPCA em 2027</th>
                <th>Parcela mínima hoje</th>
                <th>Com {pct(ipca.ano2026)} (IPCA 2026)</th>
                <th>Com {pct(ipca.ano2027)} (IPCA 2027)</th>
              </tr>
            </thead>
            <tbody>
              {escolas.map(e => (
                <tr key={e.nome} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '.45rem 0', fontWeight: 700, color: '#002933' }}>{e.nome}</td>
                  <td>{brl(e.parcelaHoje)}</td>
                  <td>{brl(e.parcelaHoje * (1 + ipca.ano2026 / 100))}</td>
                  <td>{brl(e.parcelaHoje * (1 + ipca.ano2027 / 100))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ fontSize: '.68rem', color: '#94a3b8', marginTop: '.4rem' }}>Simulação sobre a parcela mínima do contrato, sem excedentes. Estimativa de mercado, não é o índice oficial.</div>
        </div>
      ) : null}
    </div>
  )
}
