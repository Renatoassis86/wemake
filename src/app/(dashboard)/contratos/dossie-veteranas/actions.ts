'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { CAMPOS_MANUAIS, CAMPOS_NUMERICOS } from '@/lib/dossie-veteranas'
import type { ActionResult } from '@/lib/actions'

/** Grava os campos preenchidos à mão do dossiê de uma escola (upsert por escola_id). */
export async function salvarDossieManual(escolaId: string, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Não autenticado.' }
  if (!escolaId) return { success: false, error: 'Escola não informada.' }

  const linha: Record<string, string | number | null> = { escola_id: escolaId, updated_by: user.id, updated_at: new Date().toISOString() }
  for (const campo of CAMPOS_MANUAIS) {
    if (!formData.has(campo)) continue
    const bruto = String(formData.get(campo) ?? '').trim()
    if (bruto === '') { linha[campo] = campo === 'esk_status' ? 'pendente' : null; continue }
    if (CAMPOS_NUMERICOS.has(campo)) {
      const n = Number(bruto.replace(/\./g, '').replace(',', '.'))
      if (Number.isNaN(n)) return { success: false, error: `Valor inválido em ${campo}.` }
      linha[campo] = n
    } else {
      linha[campo] = bruto
    }
  }

  // Escrita pelo servidor (service role): a tabela só libera leitura ao usuário comum.
  const { error } = await createAdminClient().from('dossie_veteranas').upsert(linha, { onConflict: 'escola_id' })
  if (error) {
    const semTabela = /dossie_veteranas|schema cache|does not exist/i.test(error.message)
    return { success: false, error: semTabela ? 'Tabela dossie_veteranas ainda não existe. Rode o arquivo add_dossie_veteranas.sql no Supabase.' : error.message }
  }
  revalidatePath('/contratos/dossie-veteranas')
  return { success: true, id: escolaId }
}
