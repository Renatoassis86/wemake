'use client'

import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export interface ArquivoDossie { id: string; nome: string; url: string; criadoEm: string; categoria: string; tamanho?: number | null }

const ROTULO: Record<string, string> = { contrato: 'Contrato', aditivo: 'Aditivo' }

/** Local de anexar contrato ou aditivo de uma escola: sobe pro bucket e registra em contratos_arquivos. */
export function DossieArquivos({ escolaId, escolaNome, iniciais }: { escolaId: string; escolaNome: string; iniciais: ArquivoDossie[] }) {
  const [arquivos, setArquivos] = useState(iniciais)
  const [categoria, setCategoria] = useState<'contrato' | 'aditivo'>('contrato')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const slug = escolaNome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40)

  async function enviar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 20 * 1024 * 1024) { setErro('Arquivo muito grande. Máximo: 20 MB.'); return }
    setEnviando(true); setErro('')
    const supabase = createClient()
    const ext = file.name.split('.').pop()
    const path = `contratos/${escolaId}/${categoria}_${slug}_${Date.now()}.${ext}`
    const { error: upErr } = await supabase.storage.from('documentos-oficiais').upload(path, file, { upsert: false, contentType: file.type })
    if (upErr) { setErro(upErr.message); setEnviando(false); return }
    const { data: doc, error: dbErr } = await supabase.from('contratos_arquivos')
      .insert({ escola_id: escolaId, nome: file.name, path, tamanho: file.size, tipo: file.type, categoria })
      .select('id, nome, created_at, tamanho').single()
    if (dbErr) { setErro(dbErr.message); setEnviando(false); return }
    const { data: u } = supabase.storage.from('documentos-oficiais').getPublicUrl(path)
    setArquivos(prev => [{ id: doc.id, nome: doc.nome, url: u.publicUrl, criadoEm: doc.created_at, categoria, tamanho: doc.tamanho }, ...prev])
    setEnviando(false)
    if (input.current) input.current.value = ''
  }

  return (
    <div style={{ border: '1px dashed #00889e', borderRadius: 10, padding: '.9rem 1rem', background: '#f4fbfc' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.6rem', alignItems: 'center', marginBottom: arquivos.length ? '.7rem' : 0 }}>
        <strong style={{ fontSize: '.78rem', color: '#002933' }}>Anexar na plataforma</strong>
        <select value={categoria} onChange={ev => setCategoria(ev.target.value as 'contrato' | 'aditivo')}
          style={{ fontSize: '.78rem', padding: '.3rem .5rem', borderRadius: 6, border: '1px solid #cbd5e1' }}>
          <option value="contrato">Contrato</option>
          <option value="aditivo">Aditivo</option>
        </select>
        <button type="button" onClick={() => input.current?.click()} disabled={enviando}
          style={{ fontSize: '.78rem', fontWeight: 700, padding: '.35rem .8rem', borderRadius: 8, border: 'none', background: '#00889e', color: '#fff', cursor: enviando ? 'wait' : 'pointer' }}>
          {enviando ? 'Enviando…' : 'Escolher arquivo (PDF, Word ou imagem)'}
        </button>
        <input ref={input} type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={enviar} style={{ display: 'none' }} />
        {erro ? <span style={{ fontSize: '.75rem', color: '#dc2626' }}>{erro}</span> : null}
      </div>
      {arquivos.length > 0 ? (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '.35rem' }}>
          {arquivos.map(a => (
            <li key={a.id} style={{ fontSize: '.8rem', display: 'flex', gap: '.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '.65rem', fontWeight: 700, padding: '.1rem .45rem', borderRadius: 99, background: a.categoria === 'aditivo' ? '#fef3c7' : '#dcfce7', color: a.categoria === 'aditivo' ? '#92400e' : '#166534' }}>
                {ROTULO[a.categoria] ?? a.categoria}
              </span>
              <a href={a.url} target="_blank" rel="noopener noreferrer" style={{ color: '#00889e', fontWeight: 600 }}>{a.nome}</a>
              <span style={{ color: '#94a3b8' }}>{new Date(a.criadoEm).toLocaleDateString('pt-BR')}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p style={{ margin: 0, fontSize: '.76rem', color: '#64748b' }}>Nenhum arquivo anexado na plataforma ainda.</p>
      )}
    </div>
  )
}
