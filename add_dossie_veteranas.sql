-- Dossiê das escolas veteranas (módulo Gestão de Contratos).
-- Guarda só o que a equipe preenche à mão. O restante do dossiê vem dos contratos,
-- aditivos e arquivos que já existem (contratos, contratos_aditivos, contratos_arquivos).
-- A página funciona sem esta tabela (campos manuais ficam desabilitados até rodar o SQL).

CREATE TABLE IF NOT EXISTS dossie_veteranas (
  escola_id UUID PRIMARY KEY REFERENCES escolas(id) ON DELETE CASCADE,

  -- Condições acordadas (conferidas contra o PDF)
  reajuste_anual        TEXT,
  censo_alunos          INTEGER,
  censo_data            DATE,
  censo_obs             TEXT,
  valor_pago_2026       NUMERIC(14,2),
  valor_pago_2026_obs   TEXT,
  observacoes           TEXT,

  -- Dados para cadastro na Eskolare
  esk_razao_social      TEXT,
  esk_nome_plataforma   TEXT,
  esk_inscricao_estadual TEXT,
  esk_contato_nome      TEXT,
  esk_contato_email     TEXT,
  esk_contato_telefone  TEXT,
  esk_financeiro_email  TEXT,
  esk_financeiro_telefone TEXT,
  esk_recebe_kits       TEXT,
  esk_forma_pagamento   TEXT,
  esk_parcelas          INTEGER,
  esk_primeira_parcela  DATE,
  esk_preco_kit         NUMERIC(14,2),
  esk_status            TEXT NOT NULL DEFAULT 'pendente',  -- pendente | pronto | cadastrado

  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE dossie_veteranas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dossie_veteranas: authenticated select" ON dossie_veteranas;
CREATE POLICY "dossie_veteranas: authenticated select"
  ON dossie_veteranas FOR SELECT
  USING (auth.uid() IS NOT NULL);
-- Escrita só pelo servidor (service role), via ação da página.

-- Tipo do arquivo anexado ao contrato: 'contrato' (padrão) ou 'aditivo'.
-- A coluna categoria já existe em contratos_arquivos (add_categoria_contratos_arquivos.sql).

NOTIFY pgrst, 'reload schema';
