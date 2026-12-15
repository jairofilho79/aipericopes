# Skill editorial — nó do Roadmap Bíblico (`roadmap-no`)

Espelha o rigor de `.agent/skills/introducao-livro/SKILL.md` para os nós da
trilha Fundamentos (`data/roadmaps/nos/<slug>.json`). Vale para qualquer
agente (ou humano) que escreva/revise um nó.

## Contrato do nó (obrigatório)

1. **Pergunta-guia viva** (nunca título acadêmico: nada de "Soteriologia").
   Termos técnicos só depois de explicados em linguagem simples.
2. **3 seções Observar → Ler → Pesar**, 3–6 min no total, prosa calorosa e
   ritmada (pronta para TTS Algenib): frases equilibradas, pausas naturais,
   **zero listas secas e zero URLs** no corpo editorial. O validador reprova
   `http(s)://` no texto.
3. **Luz nos Originais**: 2–4 notas hebraico/grego consolidadas
   (`fonteLexica` STEPBible), sempre como clareza prática ("o que esta
   palavra realmente significava"), nunca exibição gramatical. `mitoComum`
   quando uma tradução popular engana.
4. **2–4 perícopes-âncora** com `ordem` real de `data/pericopes.json`,
   `papel` (`ancora|fundamento_at|cumprimento_nt|aplicacao`) e `porQueLer`.
   Parear AT+NT quando aplicável. **Zero referência inventada** — o
   `scripts/validar-roadmap.ts` confere no build.
5. **Triagem Teológica** (`triageTier`):
   - `habilidade` / `essencial`: exposição direta.
   - `secundario` / `aberto`: bloco **Leituras lado a lado** obrigatório,
     resumindo cada tradição com respeito, sem decretar vencedor.
6. **Vozes Fiéis ao Texto** (só onde houver excerto verificável): citação
   curta, historicamente situada, subordinada às Escrituras (At 17:11).
   Paráfrase deve ser rotulada como paráfrase em `ressalva`. Nunca inventar
   citação.
7. **Fechamento leve**: `perguntaReflexaoOpcional` pessoal e curta.

## Regras de fidelidade

- Proibido generalizar caso particular da narrativa como regra universal.
- Distinguir o que a perícope **declara**, o que é **conexão canônica** e o
  que é **inferência debatida** (método Observar → Ler → Pesar).
- Nada de defender arcaísmos de tradução (ARC) nem leituras apoiadas neles;
  divergências de tradução se explicam nos originais (BLIVRE única + notas).
- Discernimento sem polemismo: desarmar o proof-texting ensinando a ler a
  perícope inteira, não transformando o nó em arena.
- Passar cada lote pela auditoria anti-invenção (`.claude/skills/caca-invencao/`)
  e rodar `npm run validar:roadmap` (0 erros) antes de publicar.

## Ao criar um nó novo

1. Adicionar resumo em `data/roadmaps/trilhas/fundamentos.json` (estágio,
   coluna/linha, eraIds, pericopesOrdem idênticas às âncoras, aresta
   `pre_requisito`/`cumprimento_at_nt`/`leitura_paralela`).
2. Escrever `data/roadmaps/nos/<slug>.json` conforme este contrato.
3. Regenerar `data/roadmaps/grafo.json` e rodar `npm run shard` (valida +
   fatia para `public/data/roadmaps/`).
