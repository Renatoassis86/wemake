import extraidoJson from '@/data/dossie-veteranas.json'
import { cnpjValido } from '@/lib/validacao-docs'

/** O que foi lido dos PDFs (contrato + aditivos). Tudo opcional: o que o documento não diz fica vazio. */
export interface DossieExtraido {
  escola?: string
  gerado_em?: string
  documentos?: { tipo: string; titulo: string; fileId?: string; tem_assinatura_comprovada?: boolean | null; data_assinatura?: string | null; efeito_resumo?: string | null }[]
  partes?: Record<string, string | null>
  vigencia?: { inicio?: string | null; fim?: string | null; meses?: number | null; renovacao?: string | null }
  objeto_resumo?: string | null
  modelo_comercial?: string | null
  valores?: {
    descricao?: string | null; mensalidade_inicial?: number | null; desconto_progressivo?: string | null; forma_de_calculo?: string | null
    por_ano?: { ano: number; valor_mensal?: number | null; valor_anual?: number | null; valor_por_aluno?: number | null }[]
  }
  minimo_alunos?: { tolerancia_flutuacao?: string | null; regra_excedente?: string | null; por_ano?: { ano: number; minimo?: number | null }[] }
  censo?: { existe_clausula?: boolean | null; periodicidade_ou_data?: string | null; como_funciona?: string | null; clausula?: string | null; resultado_censo_2026?: string | null }
  reajuste_anual?: { indice?: string | null; data_base?: string | null; regra?: string | null; clausula?: string | null; tabela_propria?: string | null }
  pagamento?: { forma?: string | null; parcelas?: string | null; dia_vencimento?: string | null; primeira_parcela?: string | null; juros?: string | null; multa?: string | null; clausula?: string | null }
  devido_em_2026?: { valor_previsto_total?: number | null; como_calculei?: string | null; parcelas_2026?: string | null }
  comodato_equipamentos?: string | null
  rescisao_e_multa?: string | null
  foro?: string | null
  clausulas_especiais?: string[]
  dados_para_eskolare?: Record<string, string | null>
  lacunas_vs_modelo_atual?: { item: string; situacao: 'ok' | 'ausente' | 'divergente' | string; detalhe?: string | null }[]
  pontos_de_atencao?: string[]
  avisos?: string[]
  reajuste_2027?: Reajuste2027
}

/** Como o contrato manda reajustar para 2027 (resumo conferido contra as cláusulas). */
export interface Reajuste2027 {
  tipo: 'ipca' | 'tabela' | 'fixo' | 'kit' | 'sem_reajuste_2027' | string
  rotulo: string
  valor: string
  quando: string
  clausula: string
  sem_indice?: boolean
  alerta?: string
  obs?: string
}

/** Campos preenchidos à mão (tabela dossie_veteranas). */
export interface DossieManual {
  escola_id: string
  reajuste_anual: string | null
  censo_alunos: number | null
  censo_data: string | null
  censo_obs: string | null
  valor_pago_2026: number | null
  valor_pago_2026_obs: string | null
  observacoes: string | null
  esk_razao_social: string | null
  esk_nome_plataforma: string | null
  esk_inscricao_estadual: string | null
  esk_contato_nome: string | null
  esk_contato_email: string | null
  esk_contato_telefone: string | null
  esk_financeiro_email: string | null
  esk_financeiro_telefone: string | null
  esk_recebe_kits: string | null
  esk_forma_pagamento: string | null
  esk_parcelas: number | null
  esk_primeira_parcela: string | null
  esk_preco_kit: number | null
  esk_status: string | null
}

export const CAMPOS_MANUAIS = [
  'reajuste_anual', 'censo_alunos', 'censo_data', 'censo_obs', 'valor_pago_2026', 'valor_pago_2026_obs', 'observacoes',
  'esk_razao_social', 'esk_nome_plataforma', 'esk_inscricao_estadual', 'esk_contato_nome', 'esk_contato_email', 'esk_contato_telefone',
  'esk_financeiro_email', 'esk_financeiro_telefone', 'esk_recebe_kits', 'esk_forma_pagamento', 'esk_parcelas', 'esk_primeira_parcela',
  'esk_preco_kit', 'esk_status',
] as const
export const CAMPOS_NUMERICOS = new Set(['censo_alunos', 'valor_pago_2026', 'esk_parcelas', 'esk_preco_kit'])

export function extraidoDaEscola(escolaId: string): DossieExtraido | null {
  return ((extraidoJson as unknown as Record<string, DossieExtraido>)[escolaId]) ?? null
}

/** Kit Paideia da Eskolare por série (mapa da skill eskolare-loja-b2c). Fund. II e Médio ainda sem kit mapeado. */
export const KIT_POR_SERIE: Record<string, string | null> = {
  infantil2: 'kit-paideia-infantil-ii', infantil3: 'kit-paideia-infantil-iii-1', infantil4: 'kit-paideia-infantil-iii-2', infantil5: 'kit-paideia-infantil-v-1',
  fund1_ano1: 'kit-paideia-1o-ano', fund1_ano2: 'kit-paideia-2o-ano', fund1_ano3: 'kit-paideia-3o-ano', fund1_ano4: 'kit-paideia-4o-ano', fund1_ano5: 'kit-paideia-5o-ano',
  fund2_ano6: null, fund2_ano7: null, fund2_ano8: null, fund2_ano9: null, medio_1s: null, medio_2s: null, medio_3s: null,
}

export interface ItemEskolare { rotulo: string; valor: string | null; ok: boolean; origem: string; obrigatorio?: boolean }

const txt = (...v: (string | null | undefined)[]) => v.map(x => (x ?? '').toString().trim()).find(Boolean) || null

/** Monta a régua da Eskolare para uma escola: o dado, de onde veio e se está completo. */
export function reguaEskolare(args: {
  escola: { nome: string; cnpj: string | null; rua: string | null; numero: string | null; bairro: string | null; cidade: string | null; estado: string | null; cep: string | null; contato_nome: string | null; email: string | null; telefone: string | null }
  contrato: { valor_total: number | null; livro_qtds?: unknown } & Record<string, any>
  precad: Record<string, any> | null
  manual: Partial<DossieManual> | null
  extraido: DossieExtraido | null
  totalAlunos: number
}): ItemEskolare[] {
  const { escola: e, precad: p, manual: m, extraido: x } = args
  const esk = x?.dados_para_eskolare ?? {}
  const razao = txt(m?.esk_razao_social, p?.razao_social, esk.razao_social, x?.partes?.contratante_razao_social)
  const ie = txt(m?.esk_inscricao_estadual, esk.inscricao_estadual)
  const endereco = [e.rua, e.numero, e.bairro, e.cidade && `${e.cidade}/${e.estado ?? ''}`].filter(Boolean).join(', ')
  const cep = txt(e.cep, p?.cep)
  const contatoNome = txt(m?.esk_contato_nome, e.contato_nome, p?.legal_nome, esk.contato_portal)
  const contatoEmail = txt(m?.esk_contato_email, e.email, p?.legal_email, p?.email_institucional)
  const contatoTel = txt(m?.esk_contato_telefone, e.telefone, p?.legal_whatsapp, p?.telefone_institucional)
  const finEmail = txt(m?.esk_financeiro_email, p?.fin_email_cobranca, esk.email_financeiro)
  const finTel = txt(m?.esk_financeiro_telefone)
  const recebe = txt(m?.esk_recebe_kits, p?.entrega_mesmo_endereco ? 'Mesmo endereço da escola' : null, esk.quem_recebe_kits)
  const forma = txt(m?.esk_forma_pagamento, x?.pagamento?.forma)
  const parcelas = m?.esk_parcelas ?? (x?.pagamento?.parcelas ? String(x.pagamento.parcelas) : null)
  const primeira = txt(m?.esk_primeira_parcela, x?.pagamento?.primeira_parcela)
  const preco = m?.esk_preco_kit != null ? String(m.esk_preco_kit) : null
  const cnpj = txt(e.cnpj)
  const cnpjOk = cnpj ? cnpjValido(cnpj) : false
  const somaKits = args.totalAlunos

  const origem = (manual: unknown, ...outras: string[]) => (manual ? 'Preenchido na plataforma' : outras.filter(Boolean)[0] ?? '—')
  return [
    { rotulo: 'CNPJ (dígito válido)', valor: cnpj ? `${cnpj}${cnpjOk ? '' : ' — dígito inválido'}` : null, ok: cnpjOk, origem: 'Cadastro da escola', obrigatorio: true },
    { rotulo: 'Razão social', valor: razao, ok: !!razao, origem: origem(m?.esk_razao_social, p?.razao_social ? 'Pré-cadastro da escola' : '', esk.razao_social ? 'Contrato (PDF)' : ''), obrigatorio: true },
    { rotulo: 'Nome na plataforma', valor: txt(m?.esk_nome_plataforma, e.nome), ok: true, origem: m?.esk_nome_plataforma ? 'Preenchido na plataforma' : 'Cadastro da escola', obrigatorio: true },
    { rotulo: 'Inscrição estadual', valor: ie, ok: !!ie, origem: origem(m?.esk_inscricao_estadual, esk.inscricao_estadual ? 'Contrato (PDF)' : 'Não consta em nenhuma base'), obrigatorio: false },
    { rotulo: 'Endereço de faturamento e entrega + CEP', valor: endereco && cep ? `${endereco} · CEP ${cep}` : null, ok: !!(endereco && cep && e.rua && e.numero), origem: 'Cadastro da escola', obrigatorio: true },
    { rotulo: 'Contato do portal (nome, e-mail, telefone)', valor: [contatoNome, contatoEmail, contatoTel].filter(Boolean).join(' · ') || null, ok: !!(contatoNome && contatoEmail && contatoTel), origem: origem(m?.esk_contato_nome, 'Cadastro / representante legal'), obrigatorio: true },
    { rotulo: 'Financeiro (e-mail e telefone)', valor: [finEmail, finTel].filter(Boolean).join(' · ') || null, ok: !!(finEmail && finTel), origem: origem(m?.esk_financeiro_email, p?.fin_email_cobranca ? 'Pré-cadastro da escola' : ''), obrigatorio: true },
    { rotulo: 'Quem recebe os kits', valor: recebe, ok: !!recebe, origem: origem(m?.esk_recebe_kits, p ? 'Pré-cadastro da escola' : ''), obrigatorio: true },
    { rotulo: 'Forma de pagamento', valor: forma, ok: !!forma, origem: origem(m?.esk_forma_pagamento, 'Contrato (PDF)'), obrigatorio: true },
    { rotulo: 'Nº de parcelas', valor: parcelas != null ? String(parcelas) : null, ok: parcelas != null && parcelas !== '', origem: origem(m?.esk_parcelas, 'Contrato (PDF)'), obrigatorio: true },
    { rotulo: '1ª parcela', valor: primeira, ok: !!primeira, origem: origem(m?.esk_primeira_parcela, 'Contrato (PDF)'), obrigatorio: true },
    { rotulo: 'Preço acordado por kit', valor: preco, ok: !!preco, origem: origem(m?.esk_preco_kit, 'A definir (estratégia 2027)'), obrigatorio: true },
    { rotulo: 'Alunos a cadastrar por série', valor: somaKits ? `${somaKits} alunos` : null, ok: somaKits > 0, origem: 'Contrato (quantidade por série)', obrigatorio: true },
  ]
}
