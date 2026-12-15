# PRD — Roadmap Bíblico de Fundamentos (`aiPericopes`)

**Data:** 2026-12-14  
**Status:** PRD — Proposta V1 (após entrevista de alinhamento)  
**Produto:** `aiPericopes` (`aipericopes.com`)  
**Público primário:** Iniciante absoluto na leitura e compreensão estruturada da Bíblia  

---

## 1. Resumo Executivo

### 1.1 Declaração de Intenção

Construir dentro do **aiPericopes** o **Roadmap Bíblico de Fundamentos**: um mapa visual editorial sob medida, **100% autocontido no aplicativo** e movido a **boas perguntas progressivas**, desenhado para formar no **iniciante absoluto** um "piso" bíblico sólido, claro e honesto — livre de *proof-texting*, de sectarismos e de interpretações apoiadas em erros ou arcaísmos de tradução — para que ele amadureça nas Escrituras e possa entrar em debates teológicos futuros de forma consciente e fundamentada.

Todo o currículo nasce sustentado por uma fundação de dados própria — **Story Map (12 Eras Bíblicas) + Grafo de Conhecimento Bíblico** — ancorada nas **2.823 perícopes completas** do catálogo e apoiada em estudos consolidados do **hebraico e do grego** (com uso criterioso de datasets *open source*).

### 1.2 O Problema e a Oportunidade

O levantamento do ecossistema digital mostra que não existe hoje um equivalente aberto, interativo e em português do `roadmap.sh` voltado ao aprendizado progressivo da Bíblia por unidades literárias completas:

- **Grafos exploratórios sem pedagogia:** projetos como *Hermeneutica*, *LogiaGraph*, *Biblical Connections* e o *3D Bible Labs* organizam milhares de referências cruzadas, pessoas e lugares, mas não respondem ao iniciante *"por onde começo?"* nem *"por que isso importa?"*. Até grafos cuidadosos como o do *3D Bible Labs* dedicam apenas ~0,6% dos nós (38 de 6.024) a conceitos teológicos e termos originais.
- **Currículos lineares sem mapa de dependências:** iniciativas como *Theology Insights* (38 tópicos em 6 estágios) e *BiblicalTraining.org* têm ótima progressão, mas carecem de mapa visual interativo, estão em inglês ou vinculam-se a uma confissão específica.
- **Risco do formato "caixas soltas":** replicar mecanicamente caixas estáticas ligadas a links externos (crítica recorrente ao próprio `roadmap.sh`) fragmenta o modelo mental do estudante e, no estudo bíblico, incentiva o recorte de versículos isolados fora do contexto literário.

O **aiPericopes** já resolve partes difíceis que outros projetos não têm:

1. Opera por **perícopes completas** (2.823 unidades auditadas em `data/pericopes.json`), com leitura paralela/sequencial, busca textual e semântica offline (`gemma-embedder`), referências cruzadas e **66 introduções de livros** preparadas para narração em áudio (`Algenib`).
2. Tem arquitetura PWA **offline-first** (IndexedDB + sincronização D1) sobre a **Bíblia Livre (`BLIVRE`, CC BY 3.0 BR)** — juridicamente livre para texto, estudo, IA e áudio.
3. Já possui ditado por voz (`src/components/DitarBotao.tsx`) e IA BYOK (`worker/ia-handlers.ts`).

Falta a **porta de entrada pedagógica**: o mapa vivo de perguntas que desperta sede de aprender, ensina *como* ler antes de empilhar doutrinas e guia o iniciante para dentro das próprias perícopes da Bíblia.

### 1.3 Princípios Inegociáveis de Escopo (V1)

- **Autocontido:** o usuário **nunca** sai do `aiPericopes` para estudar um nó (zero dependência de vídeos do YouTube, blogs externos ou apps terceiros).
- **Aberto sem login na V1:** o progresso do roadmap funciona imediatamente no navegador (IndexedDB local), sem barreira de cadastro antes da primeira pergunta.
- **Estética nativa:** mapa editorial sob medida em HTML/SVG responsivo, usando a tipografia de livro do app — **sem** `@xyflow/react` nem `Zustand`.
- **Fidelidade aos originais:** zero defesa de erros de tradução ou leituras baseadas em arcaísmos da ARC; prioridade a estudos consolidados a partir do **hebraico** e do **grego**.
- **Fora de escopo no V1 (preservado para Fases 2 e 3):** exploração livre do Story Map completo (~163+ histórias / todas as 2.823 perícopes / entidades), trilhas secundárias especializadas, glossário morfológico palavra-a-palavra em toda a Bíblia, sync D1 do roadmap e qualquer pista da ARC via API.Bible.

---

## 2. Princípios de Produto, Diretrizes Teológicas e Editoriais

### 2.1 Escrita para o Iniciante Absoluto (Sem Jargão como Barreira)

O leitor-alvo pode estar abrindo a Bíblia de forma estruturada pela primeira vez ou tentando reorganizar ideias soltas que ouviu na vida. Portanto:

- Cada nó abre com uma **Pergunta-Guia viva e concreta** — nunca com um título de manual acadêmico ("Soteriologia", "Escatologia", "Pneumatologia"). Termos técnicos só aparecem depois de explicados em linguagem simples, quando ajudam o leitor a reconhecer o vocabulário em livros ou conversas.
- O estudo de cada nó deve ser curto (3 a 6 minutos de leitura/escuta), escrito em prosa calorosa, clara e ritmada (pronta para narração em áudio), sem infantilizar o leitor nem pressupor vocabulário eclesiástico prévio.
- A profundidade do **hebraico e do grego** entra como **luz que desfaz nós na mente** ("por que esta palavra foi traduzida assim e o que ela realmente significava no mundo bíblico?"), jamais como exibição acadêmica de gramática.

### 2.2 Fidelidade às Escrituras Sem Sectarismo (Triagem Teológica)

Para evitar tanto o partidarismo denominacional quanto o sincretismo que mistura pressupostos incompatíveis sob o rótulo de "neutralidade", o currículo ancora-se no núcleo histórico do Cristianismo clássico (*Mere Christianity* — *"no essencial, unidade; no não essencial, liberdade; em tudo, caridade"*) balizado pelos credos ecumênicos da Igreja antiga (Credo dos Apóstolos, Credo Niceno e Definição de Calcedônia).

Todo nó carrega uma etiqueta transparente de **Triagem Teológica**:

| Etiqueta (`triageTier`) | Significado para o Leitor | Como é Apresentado no Nó |
|---|---|---|
| **`habilidade`** | Método de leitura, contexto literário, gêneros e uso responsável dos originais | Ensino prático aplicado direto às perícopes |
| **`essencial`** *(Nível 1)* | Núcleo central do Evangelho e do consenso cristão histórico | Exposição clara e direta ancorada nas perícopes-chave |
| **`secundario`** *(Nível 2)* | Questões importantes sobre as quais cristãos fiéis às Escrituras chegam a conclusões distintas (ex.: modos/sujeitos do batismo, formas de governo eclesiástico) | Bloco obrigatório **"Leituras lado a lado"**, resumindo os argumentos bíblicos de cada tradição com respeito, sem decretar vencedor |
| **`aberto`** *(Nível 3)* | Temas de fronteira ou interpretações simbólicas/cronológicas não centrais (ex.: visões sobre o milênio) | Apresentação serena da convergência central (a volta visível de Cristo e a Nova Criação) + resumo breve das leituras históricas |

### 2.3 Vozes Fiéis ao Texto (*Ressourcement*)

O aplicativo rejeita o isolamento histórico que ignora quinze séculos de exegese cristã ou descarta um comentarista pelo rótulo denominacional. Em nós selecionados, o bloco **"Vozes Fiéis ao Texto"** apresenta citações curtas e historicamente situadas, sempre subordinadas ao crivo das próprias Escrituras (Atos 17:11):

- **Pais da Igreja (séc. II–V):** Irineu de Lião, Atanásio de Alexandria, João Crisóstomo, Agostinho de Hipona *(contextualizando quando houver alegorização excessiva)*.
- **Clássicos Medievais (séc. XI–XV):** Anselmo de Cantuária, Bernardo de Claraval, Tomás de Kempis *(especialmente em Encarnação, graça e devoção)*.
- **Reformadores e Puritanos (séc. XVI–XVIII):** Martinho Lutero, João Calvino, Matthew Henry.
- **Expositores e Eruditos Evangélicos (séc. XIX–XXI):** Charles Spurgeon, C. S. Lewis, Gordon Fee & Douglas Stuart, J. Scott Duvall & J. Daniel Hays, Graeme Goldsworthy, Vaughan Roberts, Warren Wiersbe, Hernandes Dias Lopes, Craig Keener.
- **Exegetas e Pregadores Católicos Fiéis ao Texto (séc. XX–XXI):** Luís Alonso Schökel (análise literária e poética), Henri Nouwen, Raniero Cantalamessa *(com curadoria seletiva e ressalvas explícitas quando houver divergência pontual)*.

### 2.4 Discernimento Sem Polemismo

Correntes que instrumentalizam versículos isolados como pano de fundo — como Teologia da Prosperidade, Teologia do Domínio ou leituras político-ideológicas reducionistas — não são combatidas transformando o roadmap em arena polêmica. Aplica-se o princípio pedagógico da **"nota verdadeira"**: ensinar o iniciante a ler perícopes em seu contexto histórico, literário e canônico desarma o *proof-texting* por construção. Apenas no último nó do Estágio 4 (*Discernimento bíblico*) o roadmap mostra explicitamente como distorções costumam operar (versículo recortado, promessa de pacto específico universalizada fora de contexto, erro de tradução transformado em dogma).

### 2.5 Postura sobre Traduções, ARC e Idiomas Originais

O aiPericopes já consolidou em [`docs/licencas.md`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/docs/licencas.md) a decisão estratégica pela **Bíblia Livre (`BLIVRE`, CC BY 3.0 BR)** como tradução única nativa — mantendo o ritmo clássico da linhagem Almeida em português contemporâneo e com liberdade plena de texto, obra derivada e áudio.

Para o Roadmap, fica estabelecido:

1. **Nenhuma integração com ARC via API.Bible:** além de restrições de licença e IA apontadas em `docs/licencas.md`, o projeto **não** tem interesse em defender a ARC nem interpretações apoiadas em escolhas de tradução ultrapassadas ou arcaísmos.
2. **Estudo ancorado no hebraico e no grego:** quando uma palavra popularmente mal compreendida em português (*fazenda*, *caridade*, *gozo*, *temperança*, *inferno* aglutinando *Sheol/Hades/Geena*, *arrependimento/metanoia*, *justiça/tsedaqah/dikaiosyne*, *amor fiel/chesed*) ou uma variante textual conhecida (*Textus Receptus* vs. Texto Crítico) gerar confusão para o iniciante, o nó traz a explicação consolidada dos originais em linguagem clara e acessível.
3. **Crítica textual serena:** o Estágio 0 explica com tranquilidade como os manuscritos chegaram até nós, por que traduções variam em poucos trechos documentados e por que nenhuma doutrina central do Evangelho depende de versículos disputados.

### 2.6 Rigor Anti-Invenção e Honestidade Hermenêutica

Todo conteúdo editorial produzido para os nós do Roadmap deve respeitar o mesmo padrão aplicado às 2.823 perícopes em [`docs/auditoria-invencao.md`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/docs/auditoria-invencao.md) (regido por `.claude/skills/caca-invencao/`):

- **Proibido generalizar** um caso particular da narrativa bíblica como regra universal.
- **Método Observar → Ler → Pesar** (lição do *3D Bible Labs*): distinguir explicitamente o que a perícope **declara**, o que é **conexão canônica** e o que é **inferência ou leitura debatida** (ligada por aresta *leitura paralela*).
- **Zero referência inventada:** toda citação bíblica e toda referência a perícopes-âncora passa por validação determinística contra `data/pericopes.json`.

---

## 3. Arquitetura Curricular: Os 3 Eixos Pedagógicos e o Mapa de Fundamentos (V1)

### 3.1 Os Três Eixos Pedagógicos

Para evitar uma coleção solta de tópicos, o currículo articula três eixos progressivos que nunca podem ser perdidos de vista:

1. **Eixo do Método (Hermenêutica — *"Como Ler"*):** abre o roadmap no Estágio 0. Ensina que a Bíblia é uma biblioteca de gêneros distintos, que o menor tijolo saudável de sentido é a **perícope** (não o versículo isolado), e traduz para o iniciante os 5 passos da Jornada Interpretativa de Duvall & Hays: *(1) o que disse aos primeiros ouvintes → (2) o que nos separa daquela época → (3) qual verdade permanente revela sobre Deus e o ser humano → (4) como conversa com o restante da Bíblia → (5) como se vive hoje*.
2. **Eixo Diacrônico (Teologia Bíblica — *"A Grande História"*):** percorre a revelação progressiva de Deus pelas **12 Eras Bíblicas** (*Criação e Queda → Patriarcas → Êxodo e Deserto → Terra e Juízes → Reino Unido → Reino Dividido → Exílio → Retorno → Silêncio Intertestamentário → Jesus → Igreja Primitiva → Nova Criação*), acompanhando temas que nascem em Gênesis e convergem em Cristo.
3. **Eixo Sincrônico e Prático (*"O Que Toda a Bíblia Ensina Junto e Como Viver"*):** consolida os grandes pilares da fé, a vida na igreja local, a ética do Reino e o discernimento prático depois que o leitor já viu como a história se desenvolve no cânon.

### 3.2 Grade Curricular do V1 — 5 Estágios, 28 Nós-Pergunta

Cada nó tem na interface uma **Pergunta-Guia** como gancho principal de curiosidade, um título curto de conceito para o mapa e **2 a 4 perícopes-âncora** (pareando Antigo e Novo Testamento sempre que aplicável).

#### Estágio 0 — Antes de Abrir: Como Ler Sem Se Perder *(5 nós)*

| Slug | Pergunta-Guia (O Gancho) | Conceito no Mapa | Eixo | Triagem | Perícopes-Âncora de Exemplo (`ordem` no catálogo) |
|---|---|---|---|---|---|
| `biblioteca-e-unidade` | *A Bíblia é um livro único ou uma biblioteca de dezenas de livros escritos em séculos diferentes?* | Uma Biblioteca, Uma História | Método | `habilidade` | Lc 24 (caminho de Emaús); 2Tm 3:10 (`2429`); Hb 1:1 (`2446`) |
| `pericopes-nao-versiculos` | *Por que ler um versículo solto engana tanto — e o que muda quando lemos a cena inteira?* | Ler Cenas Inteiras (Perícopes) | Método | `habilidade` | Lc 1:1 (`1847`); At 17:10 (`2161`); Fp 4 (contexto de Fp 4:13) |
| `generos-literarios` | *Um salmo, um provérbio e uma carta se leem do mesmo jeito?* | Gêneros Literários da Bíblia | Método | `habilidade` | Sl 1:1 (`3047`); Pv 1:1 (`1105`); Mc 1:1 (`1748`) |
| `ponte-entre-mundos` | *O que um texto escrito há milhares de anos para outro povo tem a ver com a minha vida hoje?* | A Ponte Entre Mundos | Método | `habilidade` | Ex 19:1 (`118`); 2Tm 3:1 (`2428`); Ef 4:17 (`2346`) |
| `manuscritos-traducoes-originais` | *Como a Bíblia chegou até nós — e por que traduções diferentes às vezes mudam uma palavra?* | Manuscritos, Traduções e Originais | Método | `habilidade` | Lc 1:1 (`1847`); At 17:10 (`2161`); comparações *Sheol/Hades* e variantes |

#### Estágio 1 — O Começo, a Ruptura e a Promessa *(5 nós)*

| Slug | Pergunta-Guia (O Gancho) | Conceito no Mapa | Eixo | Triagem | Eras | Perícopes-Âncora de Exemplo (`ordem`) |
|---|---|---|---|---|---|---|
| `criacao-e-imagem-de-deus` | *Se Deus criou tudo bom e nos fez à Sua imagem, o que isso diz sobre o valor e o propósito da vida?* | Criação e Imagem de Deus | Diacrônico | `essencial` | Era 1 | Gn 1:1 (`0`); Sl 8; Jo 1:1 (`2002`) |
| `queda-e-pecado` | *De onde vem o mal no mundo — e o que a Bíblia realmente quer dizer com "pecado"?* | A Ruptura e o Pecado | Diacrônico | `essencial` | Era 1 | Gn 3:1 (`2`); Rm 3:9 (`2207`) |
| `abraao-e-a-promessa` | *Por que Deus escolheu uma única família lá atrás se Ele ama todas as nações?* | Abraão e a Promessa às Nações | Diacrônico | `essencial` | Era 2 | Gn 12:1 (`12`); Gn 15:1 (`17`); Gl 3 |
| `alianca-e-fidelidade` | *O que é uma "aliança" na Bíblia — e por que ela é diferente de um contrato comercial?* | Aliança e Amor Fiel (*Chesed*) | Diacrônico | `essencial` | Eras 2–3 | Gn 15:1 (`17`); Ex 19:1 (`118`); Jr 31:26 (`1285`) |
| `exodo-e-sentido-da-lei` | *Deus libertou primeiro ou deu a Lei primeiro? Para que servem os Dez Mandamentos?* | Êxodo, Libertação e Lei | Diacrônico | `essencial` | Era 3 | Ex 12:1 (`102`); Ex 20:1 (`119`); Gl 5:1 (`2333`) |

#### Estágio 2 — Presença, Sacrifício, Reino e Exílio *(6 nós)*

| Slug | Pergunta-Guia (O Gancho) | Conceito no Mapa | Eixo | Triagem | Eras | Perícopes-Âncora de Exemplo (`ordem`) |
|---|---|---|---|---|---|---|
| `sacrificio-e-expiacao` | *Por que o Antigo Testamento tem tantos sacrifícios de sangue — e como isso ilumina a cruz?* | Sacrifício, Expiação e Perdão | Diacrônico | `essencial` | Era 3 | Lv 16:1 (`197`); Lv 16:16 (`198`); Hb 9:11 (`2462`) |
| `tabernaculo-e-templo` | *Por que um Deus infinito mandou construir uma tenda e depois um templo para morar com gente falha?* | Presença de Deus e Templo | Diacrônico | `essencial` | Eras 3–5 | Ex 25:1 (`131`); Jo 1 (verbo habitou/tabernaculou); Ap 21:9 (`2643`) |
| `reino-de-davi-e-messias` | *Por que os reis de Israel decepcionaram tanto — e de onde veio a esperança de um Rei perfeito?* | A Promessa a Davi e o Messias | Diacrônico | `essencial` | Eras 5–6 | 2Sm 7:1 (`582`); 2Sm 7:4 (`583`); Lc 1 (anunciação) |
| `salmos-e-sabedoria` | *Pode reclamar com Deus em oração? O que os Salmos e a Sabedoria ensinam para a vida real?* | Oração Honesta e Sabedoria | Diacrônico | `habilidade` | Eras 5–6 | Sl 1:1 (`3047`); Sl 23:1 (`3068`); Pv 1:1 (`1105`) |
| `profetas-alem-do-futuro` | *Os profetas serviam apenas para prever o fim do mundo — ou eram cobradores da aliança no seu tempo?* | Como Ler os Profetas | Diacrônico | `habilidade` | Eras 6–8 | Is 53:1 (`1240`); Amós / Miqueias; Lc 4:14 (`1865`) |
| `exilio-e-novo-coracao` | *Quando tudo desmorona e o povo vai para o exílio, o plano de Deus fracassou?* | Exílio e Nova Aliança | Diacrônico | `essencial` | Eras 7–9 | Jr 31:26 (`1285`); Ez 36:16 (`1395`); 2Co 3 |

#### Estágio 3 — Jesus: O Centro de Toda a Escritura *(6 nós)*

| Slug | Pergunta-Guia (O Gancho) | Conceito no Mapa | Eixo | Triagem | Eras | Perícopes-Âncora de Exemplo (`ordem`) |
|---|---|---|---|---|---|---|
| `quatro-evangelhos-um-jesus` | *Por que existem quatro Evangelhos em vez de uma única biografia oficial de Jesus?* | Os Quatro Evangelhos e Jesus | Diacrônico | `essencial` | Era 10 | Lc 1:1 (`1847`); Jo 1:1 (`2002`); Fp 2:5 (`2361`) |
| `reino-de-deus-em-jesus` | *O que Jesus queria dizer ao anunciar que "o Reino de Deus está próximo"?* | O Reino de Deus Já e Ainda Não | Diacrônico | `essencial` | Era 10 | Mc 1:1 (`1748`); Lc 4:14 (`1865`); Mt 5:1 (`1610`) |
| `cruz-e-justificacao` | *Por que Jesus precisou morrer na cruz? O que significam redenção, propiciação e justificação?* | A Cruz e a Justificação | Sincrônico | `essencial` | Era 10 | Is 53:1 (`1240`); Rm 3:1 (`2206`); Ef 2:1 (`2340`) |
| `ressurreicao-e-esperanca` | *A ressurreição é só uma metáfora bonita ou a peça sem a qual a fé cristã inteira desaba?* | A Ressurreição Física de Jesus | Sincrônico | `essencial` | Era 10 | 1Co 15:1 (`2282`); 1Co 15:12 (`2283`); Rm 8:1 (`2217`) |
| `espirito-santo-e-pentecostes` | *Quem é o Espírito Santo — uma força impessoal ou Deus habitando no seu povo?* | Espírito Santo e Pentecostes | Sincrônico | `essencial` | Era 11 | Ez 36:16 (`1395`); At 2:1 (`2090`); Rm 8:12 (`2218`) |
| `como-ler-as-cartas` | *Por que as cartas do Novo Testamento começam com quem Deus é antes de dizer o que fazer?* | Como Ler as Cartas Apostólicas | Método | `habilidade` | Era 11 | Ef 2:11 (`2341`); Fp 2:1 (`2360`); 2Tm 3:10 (`2429`) |

#### Estágio 4 — Viver o Evangelho e Discernir com Maturidade *(6 nós)*

| Slug | Pergunta-Guia (O Gancho) | Conceito no Mapa | Eixo | Triagem | Eras | Perícopes-Âncora de Exemplo (`ordem`) |
|---|---|---|---|---|---|---|
| `graca-fe-e-obras` | *Se somos salvos pela graça e não por mérito, então fazer o bem não importa?* | Graça, Fé e Boas Obras | Sincrônico | `essencial` | Era 11 | Ef 2:1 (`2340`); Gl 5:16 (`2334`); Tiago 2 |
| `o-que-e-a-igreja` | *A igreja é um prédio, um evento de domingo ou um povo — e por que caminhar sozinho não funciona?* | O Povo da Nova Aliança (Igreja) | Sincrônico | `secundario` *(modos de governo/batismo lado a lado)* | Era 11 | At 2:14 (`2091`); Ef 2:11 (`2341`); Ef 4:1 (`2345`) |
| `etica-do-reino-e-fruto` | *Como vive no dia a dia quem segue Jesus — entre a culpa legalista e o "vale tudo"?* | Sermão do Monte e Fruto do Espírito | Sincrônico | `essencial` | Eras 10–11 | Mt 5:1 (`1610`); Mt 5:13 (`1611`); Gl 5:16 (`2334`) |
| `sofrimento-justica-oracao` | *Se Deus é bom e poderoso, por que cristãos sofrem e a Bíblia tem tantos lamentos?* | Sofrimento, Justiça e Oração | Sincrônico | `essencial` | Todas | Sl 23:1 (`3068`); Rm 8:12 (`2218`); Mt 6 (Pai Nosso) |
| `esperanca-e-nova-criacao` | *O destino final do cristão é flutuar nas nuvens ou Deus vai renovar céus e terra?* | Volta de Cristo e Nova Criação | Sincrônico | `aberto` *(milênio em leituras lado a lado)* | Era 12 | 1Co 15:12 (`2283`); Ap 21:1 (`2642`); Ap 21:9 (`2643`) |
| `discernimento-contra-distorcoes` | *Como reconhecer quando alguém usa a Bíblia para prometer riqueza fácil, poder ou agenda partidária?* | Discernimento Hermenêutico | Método / Prático | `habilidade` | Todas | Ex 12:14 (`103`); At 17:10 (`2161`); 2Tm 3:1 (`2428`) |

> **Nota editorial de calibragem:** na Fase 1A (Piloto), os `ordem` exatos de perícopes-âncora acima serão auditados caso a caso contra `data/pericopes.json` para garantir que cada nó traga **2 a 4 perícopes** ideais para o iniciante (priorizando trechos curtos/médios, narrados quando possível, e pareando AT + NT).

---

## 4. Experiência do Usuário (UX), Navegação e Anatomia do Nó

### 4.1 Acesso Aberto e Integração na Navegação Atual

O `aiPericopes` possui hoje 4 abas principais em [`src/components/BarraAbas.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/components/BarraAbas.tsx): **Hoje**, **Explorar**, **Jornada** e **Perfil**. Para preservar a barra móvel limpa e sem lotação:

- **Novas rotas em [`src/App.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/App.tsx):**
  - `/roadmap` → abre diretamente a trilha padrão (`fundamentos`) ou redireciona para `/roadmap/fundamentos`.
  - `/roadmap/:trilhaSlug` → mapa visual editorial da trilha.
  - `/roadmap/:trilhaSlug/:noSlug` → página/unidade de estudo completa do nó.
- **Pontos de entrada sem exigir login:**
  1. **Tela `Hoje` ([`src/pages/Home.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/pages/Home.tsx)):** card editorial de destaque *"Começar pelo Piso Bíblico (Roadmap)"* (para novos usuários) ou *"Continuar Roadmap: [Pergunta atual]"* (quando houver progresso em `roadmap_progresso`).
  2. **Aba `Jornada` ([`src/pages/Jornada.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/pages/Jornada.tsx)):** a seção de **Roadmap de Fundamentos** fica acessível no topo da aba **mesmo sem login** (enquanto jornadas personalizadas e sincronizadas em nuvem seguem o fluxo de conta já existente).
- **Persistência no V1:** 100% local no **IndexedDB** sem login, com aviso discreto e não intrusivo (*"Seu progresso fica salvo neste aparelho. Entre na conta quando quiser sincronizar — em breve"*, sem bloquear o estudo).

### 4.2 Visualização Editorial Sob Medida (Sem React Flow, Sem Pan/Zoom Pesado)

Em vez de um canvas 2D de fluxograma (estranho à estética literária do app e desconfortável no celular), o mapa usa um **layout editorial vertical sob medida** construído com HTML semântico + conectores **SVG** leves e estilizados via [`src/styles/app.css`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/styles/app.css):

- **Cabeçalho da Trilha:** título, proposta ("Para quem quer construir uma base sólida na Bíblia"), barra de progresso total (`X de 28 perguntas concluídas`), filtro rápido opcional (*Todas*, *Para estudar*, *Concluídas*) e legenda compacta de **Triagem Teológica** (expansível em 1 toque).
- **Espinha de Estágios (0 a 4):** cada estágio exibe número, título, resumo em 1 frase do porquê daquela etapa e indicador de progresso do estágio.
- **Topologia do Mapa:**
  - **Desktop (≥ 640px):** nós dispostos ao longo de uma espinha central com ramificações em 2 colunas para conceitos paralelos (ex.: *Salmos e Sabedoria* ao lado de *Profetas*) e linhas SVG conectando dependências (`pre_requisito` sólido, `cumprimento_at_nt` destacado em âmbar da marca, `leitura_paralela` tracejado).
  - **Mobile (< 640px):** empilhamento vertical fluido em coluna única dentro de cada estágio, preservando conectores visuais na borda esquerda — experiência natural de rolagem sem zoom acidental.
- **Cartão de cada Nó no Mapa:**
  - **Pergunta-Guia** em destaque (tipografia literária `Cormorant Garamond` / `Literata`).
  - Subtítulo curto com o conceito, etiqueta discreta de Triagem, badge das Eras do Story Map, contagem automática das perícopes-âncora lidas (ex.: `2/3 perícopes`) e ícone discreto de áudio quando houver narração.
  - Estado visual nítido: `nao_iniciado`, `em_andamento`, `concluido` ou `pulado`.

### 4.3 Anatomia Autocontida da Unidade de Estudo (`/roadmap/:trilhaSlug/:noSlug`)

Ao tocar em um nó, o leitor abre uma página de leitura editorial focada (inspirada em [`src/pages/IntroducaoLivro.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/pages/IntroducaoLivro.tsx)), composta por **seis blocos padronizados**:

1. **Cabeçalho, Contexto e Narração (Áudio):**
   - Breadcrumb (`← Voltar ao Roadmap · Estágio X`), Pergunta-Guia, conceito, etiqueta de Triagem, Eras do Story Map associadas e tempo estimado.
   - **Player de áudio Algenib** (mesma infraestrutura R2 + manifesto de palavras de `IntroducaoLivro.tsx` com destaque palavra por palavra e trilha sonora opcional): só exibido se o áudio existir (degradação silenciosa caso ainda não gravado).
2. **Estudo Guiado (Prosa Autocontida):**
   - 2 a 4 seções curtas respondendo à Pergunta-Guia com clareza, passo a passo, usando o método *Observar → Ler → Pesar*.
3. **Luz nos Originais (Hebraico e Grego):**
   - Cards limpos com 2 a 4 termos-chave consolidados do hebraico/grego ligados àquele tema (palavra original, transliteração simples, significado real no contexto bíblico e *"Cuidado com o mito / tradução popular"* quando aplicável).
4. **Perícopes-Âncora (Ler na Bíblia Agora):**
   - Lista de 2 a 4 perícopes completas (`ordem`, referência, título da perícope, tempo de leitura, papel na unidade: `fundamento_at`, `cumprimento_nt`, `ancora`, `aplicacao` e ícone de áudio se `narrado`).
   - Cada item mostra o **status real lido do progresso global** (`Não lida`, `Em andamento`, `Concluída`).
   - Clicar abre `/leitura/:ordem?de=roadmap&trilha=fundamentos&no=<slug>`. Na tela [`src/pages/Leitura.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/pages/Leitura.tsx), ao chegar pelo roadmap, um link discreto de retorno (*"Voltar à pergunta: ..."*) permite regressar ao ponto exato do nó sem se perder.
5. **Leituras Lado a Lado *(quando Nível 2/3)* e Vozes Fiéis ao Texto:**
   - Para nós `secundario` ou `aberto`, bloco respeitoso comparando as tradições fiéis às Escrituras.
   - 1 a 3 citações curtas e historicamente localizadas de Pais da Igreja, Reformadores, Clássicos ou Expositores confiáveis, com eventual nota de cautela quando pertinente.
6. **Fechamento Leve e Próxima Pergunta:**
   - **Botões de estado do nó:** *"Marcar como concluída"*, *"Deixar em andamento"* ou *"Pular por enquanto"* — sem bloquear o avanço em outros nós e sem exigir prova obrigatória.
   - **Fixação opcional:** uma pergunta pessoal curta de aplicação/síntese com textarea local e botão de **ditado por voz** reaproveitando [`src/components/DitarBotao.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/components/DitarBotao.tsx).
   - **Aprofundar com IA (opcional, BYOK):** se o usuário já tiver configurado sua chave própria (`/perfil/ia`), botão discreto *"Tirar dúvida sobre esta pergunta com IA"* que abre [`src/pages/IaChat.tsx`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/pages/IaChat.tsx) pré-ancorado exclusivamente no texto do nó e nas suas perícopes-âncora. Sem chave configurada, o bloco não polui a tela do iniciante.
   - **Navegação contínua:** CTA direto para a próxima pergunta recomendada do roadmap.

---

## 5. Arquitetura Técnica Nativa do aiPericopes

### 5.1 Adaptação Crítica sobre o Relatório Externo

Olhando a arquitetura real do repositório (`Vite 8 + React 19`, `Hono` no Cloudflare Workers, `D1`, `R2`, `IndexedDB`, conteúdo fatiado por `npm run shard` em `public/data/`), cinco decisões do relatório externo são substituídas por soluções superiores, mais leves e nativas:

| Aspecto | Proposta do Relatório Externo | Decisão Nativa do `aiPericopes` | Ganho Direto |
|---|---|---|---|
| **Armazenamento do currículo** | 4 tabelas relacionais no banco servidor (`roadmaps`, `roadmap_nodes`, `roadmap_edges`, `node_pericopes`) | **Arquivos estáticos fatiados em build-time** (`data/roadmaps/` → `public/data/roadmaps/` via `npm run shard`) | Custo zero de leitura no D1, carregamento instantâneo e **100% offline** |
| **Motor visual do mapa** | `@xyflow/react` + `Zustand` + `ELKjs/Dagre` + árvore mobile separada | **Mapa editorial HTML + SVG responsivo** em CSS puro (`src/styles/app.css`) | Zero novas dependências de UI/estado; mesma estética de livro em desktop e mobile |
| **Geração e segurança de IA** | Pipeline RAG no servidor com *Verification Pass* em runtime | **Conteúdo editorial gerado e auditado offline** (`caca-invencao` + `validar-roadmap.ts`); IA runtime apenas via **BYOK opcional** já existente | Custo de API zero no servidor para servir o roadmap e **zero risco de alucinação no texto-base** |
| **Texto bíblico e ARC** | Duas pistas com ARC via API.Bible | **BLIVRE única** + explicações consolidadas de **hebraico e grego** dentro dos nós | Zero risco jurídico de SBB/API.Bible e foco total na fidelidade aos originais |
| **Contabilidade de progresso** | Status isolado no nó + exit check obrigatório | **Progresso de perícopes derivado** da store `progresso` existente + estado leve do nó em `roadmap_progresso` (IndexedDB v7) | Coerência total entre `Hoje`, `Explorar`, `Jornada` e `Roadmap` |

### 5.2 Fundação Própria: Story Map (12 Eras) + Knowledge Graph

Embora o V1 exponha ao usuário a trilha **Fundamentos**, os dados nascem sobre a fundação estrutural que alimentará toda a Fase 2 (Story Map explorável e Grafo de Conhecimento):

```text
data/roadmaps/                    (fonte versionada no git)
├── eras.json                     # As 12 Eras Bíblicas (fundação do Story Map)
├── grafo.json                    # Nós de conceito/história e arestas tipadas
├── trilhas/
│   └── fundamentos.json          # Ordem de estágios, perguntas, coordenadas de coluna e edges
└── nos/
    ├── biblioteca-e-unidade.json # 1 arquivo por nó (conteúdo editorial + originais + âncoras)
    └── ...

public/data/roadmaps/             (saída derivada gerada por `scripts/shard-roadmaps.ts`, fora do git como `public/data/`)
├── eras.json
├── grafo.json
├── trilhas/fundamentos.json
└── nos/<slug>.json
```

#### Contratos TypeScript Propostos (`src/lib/roadmap-types.ts`)

```ts
export type TriagemTier = 'habilidade' | 'essencial' | 'secundario' | 'aberto'

export type RelacaoTipo =
  | 'pre_requisito'
  | 'aprofundamento'
  | 'cumprimento_at_nt'
  | 'leitura_paralela'

export type EraBiblica = {
  id: string // ex.: 'era-01-criacao-queda'
  ordem: number // 1..12
  titulo: string
  subtitulo: string
  periodoAproximado?: string
  livrosPrincipais: string[]
  resumo: string
  /** Preenchido progressivamente na Fase 2 para o Story Map completo. */
  historiasIds?: string[]
}

export type GrafoNoTipo = 'conceito' | 'historia' | 'pessoa' | 'lugar' | 'evento' | 'termo_original'

export type GrafoNo = {
  id: string
  tipo: GrafoNoTipo
  titulo: string
  eraIds: string[]
  /** `ordem` das perícopes em data/pericopes.json */
  pericopesOrdem: number[]
  /** Slug do nó de roadmap, quando esse conceito tem lição na trilha */
  roadmapNoSlug?: string
}

export type GrafoAresta = {
  origemId: string
  destinoId: string
  tipo: RelacaoTipo
  nota?: string
}

export type NotaOriginal = {
  idioma: 'hebraico' | 'aramaico' | 'grego'
  termoOriginal: string
  transliteracao: string
  traducaoLiteral: string
  esclarecimento: string
  mitoComum?: string
  fonteLexica: string // ex.: 'STEPBible TBESH H2617'
}

export type PericopeAncora = {
  ordem: number
  papel: 'ancora' | 'fundamento_at' | 'cumprimento_nt' | 'aplicacao'
  porQueLer: string
}

export type LeituraLadoALado = {
  tradicao: string
  resumoBiblico: string
  pericopesOrdem?: number[]
}

export type VozFiel = {
  autor: string
  era: string
  obra: string
  excerto: string
  ressalva?: string
}

export type RoadmapNoConteudo = {
  slug: string
  trilhaSlug: string
  estagio: number // 0..4
  perguntaGuia: string
  tituloMapa: string
  eixo: 'metodo' | 'diacronico' | 'sincronico' | 'pratico'
  triageTier: TriagemTier
  eraIds: string[]
  minutosEstimados: number
  secoes: { id: string; subtitulo: string; texto: string }[]
  notasOriginais: NotaOriginal[]
  pericopesAncora: PericopeAncora[]
  leiturasLadoALado?: LeituraLadoALado[]
  vozesFieis: VozFiel[]
  perguntaReflexaoOpcional: string
  proximoNoSlug?: string
  audio?: {
    arquivo: string
    duracao_segundos: number
    duracao_minutos: number
    voz: string
    modelo: string
  }
}

export type RoadmapTrilha = {
  slug: string
  titulo: string
  subtitulo: string
  versao: string
  estagios: {
    ordem: number
    titulo: string
    descricao: string
    nos: {
      slug: string
      perguntaGuia: string
      tituloMapa: string
      triageTier: TriagemTier
      eixo: RoadmapNoConteudo['eixo']
      eraIds: string[]
      pericopesOrdem: number[]
      /** Posição visual no grid do estágio no desktop (coluna 0=centro, -1=esquerda, 1=direita) */
      coluna: -1 | 0 | 1
      linha: number
      narrado?: boolean
    }[]
  }[]
  arestas: {
    origemSlug: string
    destinoSlug: string
    tipo: RelacaoTipo
  }[]
}

export type RoadmapNoStatus = 'nao_iniciado' | 'em_andamento' | 'concluido' | 'pulado'

export type RoadmapProgresso = {
  noSlug: string
  trilhaSlug: string
  status: RoadmapNoStatus
  reflexaoNota: string
  concluidoEm: string | null
  atualizadoEm: string
}
```

### 5.3 Persistência Local (IndexedDB v7) e Preparação para Sync D1

Em [`src/lib/user-db.ts`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/lib/user-db.ts) (hoje em `DB_VERSION = 6`), a migração para `DB_VERSION = 7` adiciona:

- Nova object store `roadmap_progresso` com `keyPath: 'noSlug'` e índice `by-trilha` (`trilhaSlug`).
- CRUD local assíncrono (`getRoadmapProgresso`, `listRoadmapProgressoPorTrilha`, `upsertRoadmapProgresso`).
- O cálculo de conclusão de perícopes de um nó (`ex.: 2/3 perícopes-âncora lidas`) **nunca é salvo em `roadmap_progresso`**: é derivado em tempo real da store `progresso` existente (exatamente como [`src/lib/jornadas.ts`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/lib/jornadas.ts) faz para jornadas).
- **Ponte pronta para a Fase 2:** cada registro já carrega `atualizadoEm` em ISO canônico para acoplar futuramente a uma nova entrada de `OutboxItem` + `worker/sync-logic.ts` + migration `migrations/0013_roadmap_progresso.sql` com estratégia *last-write-wins* (LWW) para quem estiver logado.

### 5.4 Datasets Open Source e Governança de Licenças

Para construir o Story Map, o Knowledge Graph e as notas de hebraico e grego sem copiar conteúdo proprietário de terceiros:

| Dataset Aberto | Uso no `aiPericopes` | Licença | Regra de Governança |
|---|---|---|---|
| **Bíblia Livre (`BLIVRE`, 2018)** | Texto bíblico base e perícopes-âncora | **CC BY 3.0 BR** | Atribuição já cumprida em `/sobre` e [`docs/licencas.md`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/docs/licencas.md) |
| **STEPBible-Data** (`TAHOT`, `TAGNT`, `TBESH`, `TBESG`) | Fonte lexical hebraica/grega e marcação de variantes `NA28`/`TR` | **CC BY 4.0** | Armazenar créditos em `docs/licencas.md` e `/sobre`; usar como base de consulta/importação para notas originais |
| **OpenBible.info** (Cross-References & Geo) | Apoio à construção do nosso grafo próprio de conexões AT/NT | **CC BY 4.0** | Atribuição a OpenBible.info em `docs/licencas.md` e `/sobre` |
| **CCEL** (obras históricas em domínio público / CC) | Consulta e verificação de excertos de Pais da Igreja e Reformadores | **Domínio Público / CC** | Traduzir/revisar com fidelidade e creditar obra + edição |
| **Theographic Bible Metadata** *(Fase 2)* | Apoio para catálogo de pessoas, lugares e eventos do Grafo | **CC BY-SA 4.0** | **Isolado em diretório/pipeline separado** para respeitar *ShareAlike* antes de compilar metadados derivados |

### 5.5 Pipeline Editorial, Áudio e Validação Determinística

1. **Skill Editorial de Nós (a criar em `.agent/skills/roadmap-no/SKILL.md`):** espelha o rigor de [`.agent/skills/introducao-livro/SKILL.md`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/.agent/skills/introducao-livro/SKILL.md) — tom acolhedor para iniciante, prosa ritmada para TTS Algenib (frases equilibradas, pausas naturais, zero listas secas no texto corrido), obrigatoriedade dos 6 blocos e checagem lexical nos originais.
2. **Auditoria Anti-Invenção:** cada lote de nós escritos passa pelo fluxo `.claude/skills/caca-invencao/` para garantir 0 afirmações desmentidas pelas Escrituras e 0 generalizações indevidas.
3. **Validador Determinístico (`scripts/validar-roadmap.ts`):** script executado em `npm test` ou passo de build que verifica:
   - Todos os `pericopesAncora[].ordem` existem em `data/pericopes.json` (0 referências quebradas).
   - Todos os `eraIds` existem em `data/roadmaps/eras.json`.
   - O subgrafo de arestas `pre_requisito` é um DAG acíclico (sem ciclos).
   - Todos os `slug` são únicos e os campos obrigatórios (inclusive `perguntaGuia`, `notasOriginais` e `perguntaReflexaoOpcional`) não estão vazios.
   - Nenhuma URL externa aparece no corpo editorial como passo obrigatório.
4. **Integração ao Build (`scripts/shard-roadmaps.ts`):** plugado em `npm run shard` no `package.json` para validar e copiar/otimizar os JSONs para `public/data/roadmaps/` (e incluído no precache/runtime cache do PWA).

---

## 6. Plano de Fases e Backlog Preservado

### Fase 1 — MVP "O Piso do Iniciante"

#### Fase 1A — Piloto Vertical (Estágio 0 Completo)
- Modelar `src/lib/roadmap-types.ts`, `data/roadmaps/eras.json` (as 12 Eras já definidas) e `data/roadmaps/grafo.json` (schema inicial).
- Criar `scripts/shard-roadmaps.ts` + `scripts/validar-roadmap.ts` integrados ao `npm run shard`.
- Evoluir `src/lib/user-db.ts` para `DB_VERSION = 7` com `roadmap_progresso`.
- Implementar as páginas `/roadmap/:trilhaSlug` (mapa visual editorial HTML/SVG) e `/roadmap/:trilhaSlug/:noSlug` (unidade de estudo de 6 blocos com progresso derivado, `DitarBotao` opcional e hook de IA BYOK opcional).
- Adicionar entrada discreta na `Hoje` e seção no topo de `Jornada` (sem exigir login) + barra de retorno suave em `Leitura.tsx` quando `?de=roadmap`.
- Redigir, auditar e publicar os **5 nós completos do Estágio 0** para validar tom, ergonomia no celular e fluidez entre nó ↔ perícope.

#### Fase 1B — Piso Completo (28 Nós) + Áudio Progressivo
- Redigir, revisar nos originais (STEPBible) e auditar (`caca-invencao`) os **23 nós dos Estágios 1 a 4**.
- Produzir narração em áudio Algenib para os nós (priorizando Estágio 0 e Estágio 3) no R2, reutilizando o fluxo de manifesto de palavras de `IntroducaoLivro.tsx`.
- Atualizar créditos em `/sobre` (`src/pages/Sobre.tsx`) e `docs/licencas.md` com as atribuições dos datasets abertos utilizados.

### Fase 2 — Motor Completo: Story Map das 12 Eras, Grafo de Conhecimento, Originais Inline e Sync

1. **Story Map Próprio Completo:** classificar todas as **2.823 perícopes** nas **12 Eras Bíblicas → ~163+ Histórias → Episódios**, permitindo navegar a Bíblia em ordem cronológico-narrativa em `Explorar` / `Jornada` (conectando Salmos ao reinado de Davi, Profetas aos reis, Cartas às viagens de Paulo).
2. **Grafo de Conhecimento Bíblico (`grafo.json`):** expandir para mapear conceitos, termos originais, pessoas, lugares e eventos com base em datasets open source (`OpenBible.info` + `Theographic` isolado em CC BY-SA).
3. **Originais Inline nas Perícopes:** integrar léxico resumido (STEPBible CC BY 4.0) dentro da tela de leitura das perícopes-âncora para o leitor consultar termos-chave em hebraico/grego sem sair do texto.
4. **Sync em Nuvem (D1):** adicionar migration `0013_roadmap_progresso.sql`, outbox e endpoints em `worker/sync-logic.ts` para sincronizar `roadmap_progresso` entre dispositivos quando o leitor fizer login.

### Fase 3 — Trilhas e Nós Secundários *(Backlog Preservado para Etapa Posterior)*

Sugestões do levantamento inicial reservadas explicitamente para depois que o "piso" (Fundamentos) estiver sólido:

1. **Trilha secundária: *Como Ler Cada Gênero Literário*** (8 nós aprofundados: Narrativa, Lei, Poesia, Sabedoria, Profecia, Evangelho, Epístola e Apocalíptica).
2. **Trilha secundária: *Panorama dos 66 Livros em 12 Eras Históricas*** (conectada diretamente às 66 páginas existentes de `/introducao/:slug`).
3. **Trilha secundária: *Sermão do Monte e os Dez Mandamentos*** (ética bíblica aprofundada por perícopes).
4. **Trilha secundária: *Estudo de Palavras Originais para Leigos*** (grandes termos hebraicos e gregos explicados a partir de perícopes-chave).
5. **Revisão Gentil de Conceitos:** integração opcional de nós antigos do roadmap à lógica de lembrete por tempo de [`src/lib/releitura.ts`](file:///Volumes/SSD%202TB%20SD/dev/biblia-pericopes/src/lib/releitura.ts).
6. **Curadoria Comunitária Aberta:** abertura controlada dos arquivos JSON de definição em `data/roadmaps/` para revisões e sugestões sob o critério explícito de Triagem Teológica e anti-invenção.

---

## 7. Critérios de Aceite (Definition of Done — V1), Riscos e Próximos Passos

### 7.1 Critérios de Aceite do V1

- [ ] Um visitante **sem login** acessa `/roadmap` pela `Hoje` ou pela `Jornada`, visualiza o mapa editorial completo dos 5 estágios no celular e no desktop sem overflow horizontal nem necessidade de pan/zoom.
- [ ] Ao abrir qualquer nó, o estudo é **100% autocontido** (0 links externos obrigatórios), traz Pergunta-Guia, estudo claro, notas dos originais (hebraico/grego), 2–4 perícopes-âncora reais do catálogo e fechamento leve com reflexão opcional (com ditado por voz).
- [ ] Concluir uma perícope-âncora em `/leitura/:ordem` atualiza automaticamente o contador daquele nó no roadmap (fonte única em `progresso`), e o botão de retorno devolve o leitor exatamente ao nó de origem.
- [ ] Todo o fluxo de leitura dos nós e do mapa funciona **offline** após o carregamento inicial do PWA.
- [ ] Qualidade e integridade verificadas com: `npm run lint`, `npm test`, `npm run typecheck:worker`, `npm run build`, `validar-roadmap.ts` (0 erros) e auditoria anti-invenção em 100% dos nós publicados.

### 7.2 Riscos e Mitigações

| Risco | Impacto | Mitigação |
|---|---|---|
| **Fadiga editorial (nós vazios/placeholder)** | Perda de confiança igual ao *The Bible Roadmap* | Lançar em duas entregas fechadas (1A: 5 nós do Estágio 0 completos; 1B: 23 nós restantes). Nunca publicar nó sem conteúdo completo e auditado. |
| **Tom acadêmico ou "jargão de seminário"** | Afastar o iniciante absoluto logo no Estágio 0 | Regra estrita na skill editorial: toda pergunta em português cotidiano; hebraico/grego sempre traduzido como clareza prática. |
| **Desequilíbrio teológico ou polêmicas** | Rejeição por leitores de tradições fiéis distintas | Triagem Teológica explícita + bloco *Leituras lado a lado* em temas Nível 2/3 + Vozes Fiéis multi-eras. |
| **Quebra de contexto entre Roadmap e Leitura** | Usuário clica na perícope e não sabe voltar ao nó | Query string `?de=roadmap&trilha=...&no=...` em `Leitura.tsx` com barra discreta de retorno ao nó. |
| **Contaminação de licença CC BY-SA** | Conflito de distribuição com código do repositório | Isolar qualquer dataset `CC BY-SA` (ex.: Theographic na Fase 2) fora do código-fonte e priorizar bases `CC BY 4.0` (STEPBible, OpenBible.info) e `CC BY 3.0 BR` (BLIVRE). |

### 7.3 Próximos Passos Imediatos

1. Revisar e aprovar a lista dos **28 nós-pergunta** e seus cortes na Seção 3.2.
2. Transformar a **Fase 1A (Piloto Vertical — Estágio 0)** em um plano técnico detalhado de implementação e redação dos 5 primeiros nós.
