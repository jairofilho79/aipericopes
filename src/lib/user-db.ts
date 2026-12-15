import { openDB, type IDBPDatabase } from 'idb'
import { remoteWinsLocal } from './sync-merge'
import { LIMITE_NOME, MAX_HISTORICO, MAX_TEXTO } from './sync-limits'
import type {
  Anotacao,
  Destaque,
  DestaqueCor,
  Jornada,
  JornadaTipo,
  PosicaoLeitura,
  PosicaoTipo,
  Progresso,
  ProgressoStatus,
} from './types'
import type { RoadmapNoStatus, RoadmapProgresso } from './roadmap-types'

const DB_NAME = 'biblia-pericopes'
const DB_VERSION = 7

export type OutboxItem =
  | {
      seq?: number
      kind: 'progresso'
      ordem: number
      status: ProgressoStatus
      atualizadoEm: string
      /** Opcionais: itens enfileirados por uma versão anterior do app não os
       *  têm, e `toPush` (sync.ts) os trata como `[]` / `false`. */
      historico?: string[]
      paraReler?: boolean
    }
  | { seq?: number; kind: 'anotacao'; nota: Anotacao; apagadoEm: string | null }
  | { seq?: number; kind: 'destaque'; destaque: Destaque; apagadoEm: string | null }
  | { seq?: number; kind: 'posicao'; posicao: PosicaoLeitura; apagadoEm: string | null }
  | { seq?: number; kind: 'jornada'; jornada: Jornada; apagadoEm: string | null }

type Schema = {
  progresso: {
    key: number
    value: Progresso
  }
  anotacoes: {
    key: string
    value: Anotacao
    indexes: { 'by-pericope': number }
  }
  destaques: {
    key: string
    value: Destaque
    indexes: { 'by-pericope': number }
  }
  posicoes: {
    key: number
    value: PosicaoLeitura
  }
  jornadas: {
    key: string
    value: Jornada
  }
  roadmap_progresso: {
    key: string
    value: RoadmapProgresso
    indexes: { 'by-trilha': string }
  }
  outbox: {
    key: number
    value: OutboxItem
  }
  meta: {
    key: string
    value: { key: string; value: string }
  }
}

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null

function db() {
  if (!dbPromise) {
    dbPromise = openDB<Schema>(DB_NAME, DB_VERSION, {
      async upgrade(database, oldVersion, _newVersion, transaction) {
        if (oldVersion < 1) {
          database.createObjectStore('progresso', { keyPath: 'pericopeOrdem' })
          const notes = database.createObjectStore('anotacoes', { keyPath: 'id' })
          notes.createIndex('by-pericope', 'pericopeOrdem')
        }
        if (oldVersion < 2) {
          database.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true })
          database.createObjectStore('meta', { keyPath: 'key' })
        }
        if (oldVersion < 3) {
          const hl = database.createObjectStore('destaques', { keyPath: 'id' })
          hl.createIndex('by-pericope', 'pericopeOrdem')
        }
        if (oldVersion < 4) {
          database.createObjectStore('posicoes', { keyPath: 'pericopeOrdem' })
        }
        if (oldVersion < 5) {
          database.createObjectStore('jornadas', { keyPath: 'id' })
        }
        if (oldVersion < 7) {
          const roadmap = database.createObjectStore('roadmap_progresso', { keyPath: 'noSlug' })
          roadmap.createIndex('by-trilha', 'trilhaSlug')
        }
        // Backfill OBRIGATÓRIO, não otimização: `remoteWinsLocal` é `>` estrito, então
        // o pull nunca reescreve uma linha local cujo atualizadoEm empata com o do
        // servidor — sem isto os campos ficariam `undefined` para sempre em quem já
        // usa o app.
        if (oldVersion < DB_VERSION) {
          const store = transaction.objectStore('progresso')
          for (const linha of await store.getAll()) {
            if (linha.historico !== undefined) continue
            await store.put({
              ...linha,
              // Linha já concluída teve ao menos uma conclusão; a única data que existe
              // hoje é o atualizadoEm.
              historico: linha.status === 'concluido' ? [linha.atualizadoEm] : [],
              paraReler: false,
            })
          }
        }
      },
    })
  }
  return dbPromise
}

export async function getProgresso(ordem: number): Promise<Progresso | undefined> {
  return (await db()).get('progresso', ordem)
}

/**
 * Escreve uma linha de `progresso` e enfileira o outbox correspondente numa
 * única transação — uma aba morta no meio não pode gravar o progresso local
 * sem enfileirar o item correspondente do outbox.
 *
 * O padrão compartilhado por todo gesto que muda o progresso (`setProgresso`,
 * `concluirProgresso`, e futuramente `desmarcarProgresso`, `zerarProgresso`,
 * `setParaReler`): abrir a transação, ler a linha anterior, montar a linha
 * nova, gravar as duas coisas, fechar. `monta` é a única parte que varia —
 * decide o que a linha vira a partir do que ela era.
 */
async function gravarProgresso(
  ordem: number,
  monta: (anterior: Progresso | undefined) => Progresso,
): Promise<Progresso> {
  const d = await db()
  const tx = d.transaction(['progresso', 'outbox'], 'readwrite')
  const store = tx.objectStore('progresso')
  const anterior = await store.get(ordem)
  const linha = monta(anterior)
  await store.put(linha)
  await tx.objectStore('outbox').put({
    kind: 'progresso',
    ordem,
    status: linha.status,
    historico: linha.historico,
    paraReler: linha.paraReler,
    atualizadoEm: linha.atualizadoEm,
  } as OutboxItem)
  await tx.done
  return linha
}

/**
 * `'concluido'` fica de fora do tipo de propósito: só `concluirProgresso`
 * grava o histórico, então esta função aceitando `'concluido'` deixaria
 * representável um estado inválido — `status: 'concluido'` com `historico`
 * vazio, que `contaComoLida`/`diasComConclusao` leem como "nunca lida".
 */
export async function setProgresso(
  ordem: number,
  status: Exclude<ProgressoStatus, 'concluido'>,
): Promise<void> {
  await gravarProgresso(ordem, (anterior) => ({
    pericopeOrdem: ordem,
    status,
    // Mudar de status NUNCA apaga o histórico nem o pin: quem os escreve são
    // concluirProgresso, desmarcarProgresso, zerarProgresso e setParaReler.
    historico: anterior?.historico ?? [],
    paraReler: anterior?.paraReler ?? false,
    atualizadoEm: new Date().toISOString(),
  }))
}

/** Une dois históricos: conjunto, mais nova primeiro, cortado em MAX_HISTORICO. */
function unirHistorico(a: readonly string[] = [], b: readonly string[] = []): string[] {
  return [...new Set([...a, ...b])].sort((x, y) => (x < y ? 1 : x > y ? -1 : 0)).slice(0, MAX_HISTORICO)
}

/**
 * Conclui a perícope: anexa a data ao histórico, marca `concluido` e limpa o
 * pin de releitura (a releitura aconteceu).
 *
 * Substitui `setProgresso(ordem, 'concluido')` como o gesto de concluir — é o
 * único lugar que faz o histórico crescer.
 */
export async function concluirProgresso(ordem: number): Promise<void> {
  await gravarProgresso(ordem, (anterior) => {
    const atualizadoEm = new Date().toISOString()
    return {
      pericopeOrdem: ordem,
      status: 'concluido',
      historico: unirHistorico([atualizadoEm], anterior?.historico),
      paraReler: false,
      atualizadoEm,
    }
  })
}

/**
 * Desmarca a perícope: volta a `nao_iniciado` e limpa o pin. O histórico fica —
 * a leitura aconteceu, e é ele que sustenta o streak.
 *
 * Consequência deliberada: `contaComoLida` exige `status === 'concluido'`,
 * então a jornada ativa regride junto. Desmarcar é desfazer, não revisitar;
 * quem quer revisitar sem regredir usa `setParaReler`.
 */
export async function desmarcarProgresso(ordem: number): Promise<void> {
  await gravarProgresso(ordem, (anterior) => ({
    pericopeOrdem: ordem,
    status: 'nao_iniciado',
    historico: anterior?.historico ?? [],
    paraReler: false,
    atualizadoEm: new Date().toISOString(),
  }))
}

/**
 * Zera o progresso das `ordens` e devolve quantas linhas mudou de fato.
 *
 * Três decisões que não são detalhe:
 *
 * 1. SÓ escreve o que muda. Zerar tudo com 32 lidas escreve 32 linhas, não
 *    2646 — senão o outbox receberia 2646 itens para mudar 32.
 * 2. Apaga a posição das ordens zeradas, COM LÁPIDE. Home.tsx prefere o
 *    checkpoint mais recente à primeira não-concluída: sem isto se zera o
 *    Antigo Testamento e o "Continuar" devolve o leitor ao meio de Isaías em
 *    vez de Gênesis 1. Sem a lápide, o pull ressuscitaria o checkpoint.
 * 3. Limpa `paraReler`: o que não consta como lido não pode estar na fila de
 *    releitura.
 *
 * O `historico` NUNCA é apagado — é o que faz o streak e o recorde
 * sobreviverem a "zerar tudo".
 */
export async function zerarProgresso(ordens: number[]): Promise<number> {
  if (ordens.length === 0) return 0
  const atualizadoEm = new Date().toISOString()
  const d = await db()
  const tx = d.transaction(['progresso', 'posicoes', 'outbox'], 'readwrite')
  const progresso = tx.objectStore('progresso')
  const posicoes = tx.objectStore('posicoes')
  const outbox = tx.objectStore('outbox')
  let mudadas = 0

  for (const ordem of ordens) {
    const anterior = await progresso.get(ordem)
    const emRepouso = !anterior || (anterior.status === 'nao_iniciado' && !anterior.paraReler)
    if (!emRepouso) {
      const linha: Progresso = {
        pericopeOrdem: ordem,
        status: 'nao_iniciado',
        historico: anterior.historico ?? [],
        paraReler: false,
        atualizadoEm,
      }
      await progresso.put(linha)
      await outbox.put({
        kind: 'progresso',
        ordem,
        status: linha.status,
        historico: linha.historico,
        paraReler: false,
        atualizadoEm,
      } as OutboxItem)
      mudadas++
    }

    // Independente do progresso já estar em repouso: um checkpoint órfão (LWW
    // remoto que zerou o status sem tocar `posicoes`, ou uma corrida entre
    // concluirProgresso e clearPosicao) tem que morrer de qualquer jeito, senão
    // o "Continuar" da Home devolve o leitor ao meio do que ele acabou de zerar.
    const posicao = await posicoes.get(ordem)
    if (posicao) {
      await posicoes.delete(ordem)
      await outbox.put({
        kind: 'posicao',
        posicao: { ...posicao, atualizadoEm },
        apagadoEm: atualizadoEm,
      } as OutboxItem)
    }
  }

  await tx.done
  return mudadas
}

/**
 * Liga/desliga o pin "quero revisitar". Não mexe em `status` nem no
 * histórico: é exatamente a alternativa não-destrutiva a desmarcar — a
 * perícope continua lida, o ✓ do Índice fica e a jornada não regride.
 */
export async function setParaReler(ordem: number, valor: boolean): Promise<void> {
  await gravarProgresso(ordem, (anterior) => ({
    pericopeOrdem: ordem,
    status: anterior?.status ?? 'nao_iniciado',
    historico: anterior?.historico ?? [],
    paraReler: valor,
    atualizadoEm: new Date().toISOString(),
  }))
}

export async function listAllProgresso(): Promise<Progresso[]> {
  return (await db()).getAll('progresso')
}

export async function doneSet(): Promise<Set<number>> {
  const all = await listAllProgresso()
  return new Set(all.filter((p) => p.status === 'concluido').map((p) => p.pericopeOrdem))
}

/** First non-completed ordem within the given sequence; if all done, last. */
export async function getProximaOrdemNaSequencia(ordens: number[]): Promise<number> {
  if (ordens.length === 0) return 0
  const done = await doneSet()
  for (const o of ordens) {
    if (!done.has(o)) return o
  }
  return ordens[ordens.length - 1]
}

export async function countConcluidasNaSequencia(ordens: number[]): Promise<number> {
  const done = await doneSet()
  return ordens.filter((o) => done.has(o)).length
}

export async function listAnotacoes(ordem: number): Promise<Anotacao[]> {
  const notas = await (await db()).getAllFromIndex('anotacoes', 'by-pericope', ordem)
  // Mais recentes primeiro: a última anotação escrita fica no topo da lista.
  return notas.sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : a.criadoEm > b.criadoEm ? -1 : 0))
}

export async function saveAnotacao(
  pericopeOrdem: number,
  texto: string,
  id?: string,
  verseRef?: string | null,
): Promise<Anotacao> {
  const now = new Date().toISOString()
  const d = await db()
  const tx = d.transaction(['anotacoes', 'outbox'], 'readwrite')
  const notas = tx.objectStore('anotacoes')
  const existing = id ? await notas.get(id) : undefined
  const note: Anotacao = {
    id: existing?.id ?? crypto.randomUUID(),
    pericopeOrdem,
    // Trunca no ponto de escrita: o servidor rejeita o lote inteiro acima de
    // MAX_TEXTO, e uma nota grande demais travaria o outbox para sempre.
    texto: texto.slice(0, MAX_TEXTO),
    // Parâmetro ausente numa edição preserva o vínculo; `null` explícito remove.
    verseRef: verseRef !== undefined ? verseRef : (existing?.verseRef ?? null),
    criadoEm: existing?.criadoEm ?? now,
    atualizadoEm: now,
  }
  await notas.put(note)
  await tx.objectStore('outbox').put({ kind: 'anotacao', nota: note, apagadoEm: null } as OutboxItem)
  await tx.done
  return note
}

export async function deleteAnotacao(id: string): Promise<void> {
  const d = await db()
  const tx = d.transaction(['anotacoes', 'outbox'], 'readwrite')
  const notas = tx.objectStore('anotacoes')
  const existing = await notas.get(id)
  await notas.delete(id)
  if (existing) {
    const now = new Date().toISOString()
    await tx.objectStore('outbox').put({
      kind: 'anotacao',
      nota: { ...existing, atualizadoEm: now },
      apagadoEm: now,
    } as OutboxItem)
  }
  await tx.done
}

/** Id determinístico do destaque: um por versículo por perícope. */
export function destaqueId(pericopeOrdem: number, verseId: string): string {
  return `${pericopeOrdem}:${verseId}`
}

/** "capitulo:versiculo" — mesmo formato aceito pelo Worker em VERSE_ID. */
const VERSE_ID_RE = /^\d+:\d+$/

/**
 * O grifo amarelo saiu da paleta no rebranding para aiPericopes: era o único
 * âmbar PERMANENTE sobre a Escritura, e a regra da marca é que só o âmbar
 * transitório — a narração passando — a toca.
 *
 * Mas a cor é dado persistido e sincronizado: quem já grifou de amarelo tem
 * registros no IndexedDB e no D1. Sem este mapa, a classe `verse-hl-amarelo`
 * fica sem regra no CSS e o grifo some da tela sem ninguém apagar nada. O
 * registro não é reescrito — regrifar sobrescreve sozinho.
 */
function corVigente(cor: DestaqueCor | 'amarelo'): DestaqueCor {
  return cor === 'amarelo' ? 'verde' : cor
}

export async function listDestaques(ordem: number): Promise<Destaque[]> {
  const linhas = await (await db()).getAllFromIndex('destaques', 'by-pericope', ordem)
  return linhas.map((d) => ({ ...d, cor: corVigente(d.cor) }))
}

export async function setDestaque(
  pericopeOrdem: number,
  verseId: string,
  cor: DestaqueCor,
): Promise<Destaque | null> {
  // Recusa no ponto de escrita: parseTexto emite blocos órfãos com ids como
  // "x:1", e o Worker rejeita qualquer verseId fora de "capitulo:versiculo" —
  // um único item assim no outbox travaria o sync inteiro para sempre (mesma
  // lógica do corte em MAX_TEXTO em saveAnotacao).
  if (!VERSE_ID_RE.test(verseId)) return null
  const now = new Date().toISOString()
  const d = await db()
  const tx = d.transaction(['destaques', 'outbox'], 'readwrite')
  const store = tx.objectStore('destaques')
  const id = destaqueId(pericopeOrdem, verseId)
  const existing = await store.get(id)
  const destaque: Destaque = {
    id,
    pericopeOrdem,
    verseId,
    cor,
    criadoEm: existing?.criadoEm ?? now,
    atualizadoEm: now,
  }
  await store.put(destaque)
  await tx.objectStore('outbox').put({ kind: 'destaque', destaque, apagadoEm: null } as OutboxItem)
  await tx.done
  return destaque
}

export async function removeDestaque(id: string): Promise<void> {
  const d = await db()
  const tx = d.transaction(['destaques', 'outbox'], 'readwrite')
  const store = tx.objectStore('destaques')
  const existing = await store.get(id)
  await store.delete(id)
  if (existing) {
    // Soft delete: a linha some daqui, mas sobe como lápide para o servidor
    // tombar a dele — senão o próximo pull ressuscitaria o destaque.
    const now = new Date().toISOString()
    await tx.objectStore('outbox').put({
      kind: 'destaque',
      destaque: { ...existing, atualizadoEm: now },
      apagadoEm: now,
    } as OutboxItem)
  }
  await tx.done
}

/**
 * Vocabulário completo do `ref` de uma posição de leitura — os mesmos ids que
 * a Leitura põe no DOM (id de seção, data-verse-id, data-fala-id). O Worker
 * mantém uma cópia (POSICAO_REF em worker/sync-logic.ts, mesmo motivo dos
 * limites em sync-limits.ts): um ref fora disso no outbox faria o servidor
 * rejeitar o lote inteiro com 400, travando o sync — daí o guard na escrita,
 * como o VERSE_ID_RE de setDestaque.
 */
const POSICAO_REF_RE =
  /^(?:\d+:\d+|(?:contexto|resenha|reflexao)-\d+|contexto|texto|resenha|reflexao|titulo|referencia|cabecalho-(?:contexto|texto|resenha|reflexoes)|cap-\d+)$/

export async function getPosicao(ordem: number): Promise<PosicaoLeitura | undefined> {
  return (await db()).get('posicoes', ordem)
}

/**
 * Grava o checkpoint local SEM enfileirar no outbox — exceção deliberada ao
 * padrão "linha + outbox na mesma transação" das outras entidades. Os eventos
 * de leitura (seção ativa, versículo tocado, item narrado) acontecem o tempo
 * todo; quem sobe para o sync é só o estado final, via enqueuePosicao() ao
 * sair da página. Perder um enqueue custa um checkpoint; encher o outbox
 * custaria um lote por scroll.
 */
export async function setPosicaoLocal(
  pericopeOrdem: number,
  tipo: PosicaoTipo,
  ref: string,
  tempo: number | null = null,
): Promise<PosicaoLeitura | null> {
  if (!POSICAO_REF_RE.test(ref)) return null
  const posicao: PosicaoLeitura = {
    pericopeOrdem,
    tipo,
    ref,
    tempo: tipo === 'narracao' && tempo !== null && Number.isFinite(tempo) ? Math.max(0, tempo) : null,
    atualizadoEm: new Date().toISOString(),
  }
  await (await db()).put('posicoes', posicao)
  return posicao
}

/** Sobe o checkpoint atual para o outbox (chamado ao sair da leitura). */
export async function enqueuePosicao(ordem: number): Promise<void> {
  const d = await db()
  const tx = d.transaction(['posicoes', 'outbox'], 'readwrite')
  const posicao = await tx.objectStore('posicoes').get(ordem)
  if (posicao) {
    await tx.objectStore('outbox').put({ kind: 'posicao', posicao, apagadoEm: null } as OutboxItem)
  }
  await tx.done
}

/** Concluir a perícope apaga o checkpoint — com lápide, senão o pull o ressuscita. */
export async function clearPosicao(ordem: number): Promise<void> {
  const d = await db()
  const tx = d.transaction(['posicoes', 'outbox'], 'readwrite')
  const store = tx.objectStore('posicoes')
  const existing = await store.get(ordem)
  await store.delete(ordem)
  if (existing) {
    const now = new Date().toISOString()
    await tx.objectStore('outbox').put({
      kind: 'posicao',
      posicao: { ...existing, atualizadoEm: now },
      apagadoEm: now,
    } as OutboxItem)
  }
  await tx.done
}

/** Todas as posições, sem filtro — acessor cru do store, consumido pelo cursor da jornada (Task 6). */
export async function listAllPosicoes(): Promise<PosicaoLeitura[]> {
  return (await db()).getAll('posicoes')
}

/** A posição mais nova dentro de um conjunto de ordens (a trilha de um testamento). */
export async function getPosicaoMaisRecente(ordens: number[]): Promise<PosicaoLeitura | undefined> {
  const conjunto = new Set(ordens)
  const todas = await (await db()).getAll('posicoes')
  let melhor: PosicaoLeitura | undefined
  for (const p of todas) {
    if (!conjunto.has(p.pericopeOrdem)) continue
    if (!melhor || p.atualizadoEm > melhor.atualizadoEm) melhor = p
  }
  return melhor
}

export async function listOutbox(): Promise<OutboxItem[]> {
  return (await db()).getAll('outbox')
}

export async function clearOutbox(upToSeq: number): Promise<void> {
  await (await db()).delete('outbox', IDBKeyRange.upperBound(upToSeq))
}

/** Esvazia o outbox inteiro (logout / troca de conta). */
export async function clearOutboxAll(): Promise<void> {
  await (await db()).clear('outbox')
}

export async function getMeta(key: string): Promise<string | undefined> {
  return (await (await db()).get('meta', key))?.value
}

export async function setMeta(key: string, value: string): Promise<void> {
  await (await db()).put('meta', { key, value })
}

export async function deleteMeta(key: string): Promise<void> {
  await (await db()).delete('meta', key)
}

/**
 * Apaga todo o dado de usuário local (progresso, anotações e outbox) numa
 * transação só. Usado quando a sessão pertence a outra conta que não a dona
 * dos dados gravados neste dispositivo.
 */
export async function clearAllUserData(): Promise<void> {
  const d = await db()
  const tx = d.transaction(
    ['progresso', 'anotacoes', 'destaques', 'posicoes', 'jornadas', 'roadmap_progresso', 'outbox'],
    'readwrite',
  )
  await Promise.all([
    tx.objectStore('progresso').clear(),
    tx.objectStore('anotacoes').clear(),
    tx.objectStore('destaques').clear(),
    tx.objectStore('posicoes').clear(),
    tx.objectStore('jornadas').clear(),
    tx.objectStore('roadmap_progresso').clear(),
    tx.objectStore('outbox').clear(),
    tx.done,
  ])
}

/**
 * Aplica o progresso vindo do pull. Duas políticas na mesma linha, de propósito:
 * `status` e `paraReler` seguem o LWW por `atualizadoEm`; `historico` é união
 * de conjuntos e roda FORA da guarda do LWW — senão um lote que perdeu o LWW
 * levaria junto uma conclusão feita offline, que nunca mais voltaria.
 *
 * A contagem alimenta o live refresh (sync-event.ts): "veio no payload" não é
 * "mudou aqui", e uma união que cresceu conta tanto quanto um status novo.
 */
export async function applyRemoteProgresso(
  items: {
    pericopeOrdem: number
    status: ProgressoStatus
    historico?: string[]
    paraReler?: boolean
    atualizadoEm: string
  }[],
): Promise<number> {
  const d = await db()
  let aplicadas = 0
  for (const item of items) {
    const local = await d.get('progresso', item.pericopeOrdem)
    const remotoVence = remoteWinsLocal(item.atualizadoEm, local?.atualizadoEm)
    const historico = unirHistorico(item.historico, local?.historico)
    // Comparação exata, não só de tamanho: com `local.historico` já no teto de
    // MAX_HISTORICO, uma entrada nova pode expulsar a mais antiga sem mudar o
    // tamanho — só o conteúdo. `historico` é sempre mais-nova-primeiro, então
    // comparar posição a posição é suficiente (não precisa de Set).
    const anteriorHistorico = local?.historico
    const uniaoMudou =
      anteriorHistorico === undefined ||
      historico.length !== anteriorHistorico.length ||
      historico.some((data, i) => data !== anteriorHistorico[i])
    if (!remotoVence && !uniaoMudou) continue
    await d.put('progresso', {
      pericopeOrdem: item.pericopeOrdem,
      status: remotoVence ? item.status : (local?.status ?? item.status),
      historico,
      // `item.paraReler` ausente (servidor/cliente antigo) não é "remoto diz
      // false" — é "remoto não opina", e opinião nenhuma não pode apagar o pin
      // local, mesmo com o LWW do status do lado do remoto.
      paraReler: remotoVence ? (item.paraReler ?? local?.paraReler ?? false) : (local?.paraReler ?? false),
      atualizadoEm:
        remotoVence || !local ? item.atualizadoEm : local.atualizadoEm,
    })
    aplicadas++
  }
  return aplicadas
}

export async function applyRemoteAnotacoes(
  items: {
    id: string
    pericopeOrdem: number
    texto: string
    verseRef?: string | null
    criadoEm: string
    atualizadoEm: string
    apagadoEm: string | null
  }[],
): Promise<number> {
  const d = await db()
  let aplicadas = 0
  for (const item of items) {
    const local = await d.get('anotacoes', item.id)
    if (!remoteWinsLocal(item.atualizadoEm, local?.atualizadoEm)) continue
    if (item.apagadoEm) {
      // Lápide de linha que já não existe aqui: deletar não muda nada, e
      // reentrega de lápide é rotina no pull — contar isso acordaria as telas
      // por nada.
      if (!local) continue
      await d.delete('anotacoes', item.id)
      aplicadas++
    } else {
      const { apagadoEm: _apagadoEm, ...nota } = item
      // Linha vinda de servidor sem a coluna (ou de antes da migration) entra
      // como null: o tipo local exige o campo presente.
      await d.put('anotacoes', { ...nota, verseRef: nota.verseRef ?? null })
      aplicadas++
    }
  }
  return aplicadas
}

export async function applyRemotePosicoes(
  items: {
    pericopeOrdem: number
    tipo: PosicaoTipo
    ref: string
    tempo: number | null
    atualizadoEm: string
    apagadoEm: string | null
  }[],
): Promise<number> {
  const d = await db()
  let aplicadas = 0
  for (const item of items) {
    const local = await d.get('posicoes', item.pericopeOrdem)
    if (!remoteWinsLocal(item.atualizadoEm, local?.atualizadoEm)) continue
    if (item.apagadoEm) {
      if (!local) continue
      await d.delete('posicoes', item.pericopeOrdem)
      aplicadas++
    } else {
      const { apagadoEm: _apagadoEm, ...posicao } = item
      await d.put('posicoes', posicao)
      aplicadas++
    }
  }
  return aplicadas
}

export async function applyRemoteDestaques(
  items: {
    id: string
    pericopeOrdem: number
    verseId: string
    cor: DestaqueCor
    criadoEm: string
    atualizadoEm: string
    apagadoEm: string | null
  }[],
): Promise<number> {
  const d = await db()
  let aplicadas = 0
  for (const item of items) {
    const local = await d.get('destaques', item.id)
    if (!remoteWinsLocal(item.atualizadoEm, local?.atualizadoEm)) continue
    if (item.apagadoEm) {
      if (!local) continue
      await d.delete('destaques', item.id)
      aplicadas++
    } else {
      const { apagadoEm: _apagadoEm, ...destaque } = item
      await d.put('destaques', destaque)
      aplicadas++
    }
  }
  return aplicadas
}

export async function listJornadas(): Promise<Jornada[]> {
  const todas = await (await db()).getAll('jornadas')
  // Mais recente primeiro: a ativa (se houver) tende ao topo, e o histórico
  // desce em ordem de uso.
  return todas.sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : a.criadoEm > b.criadoEm ? -1 : 0))
}

export async function getJornada(id: string): Promise<Jornada | undefined> {
  const d = await db()
  return d.get('jornadas', id)
}

/**
 * Lista todas as jornadas ativas (não arquivadas), ordenadas pela mais recentemente atualizada.
 */
export async function listJornadasAtivas(): Promise<Jornada[]> {
  const todas = await listJornadas()
  return todas
    .filter((j) => j.arquivadaEm === null)
    .sort((a, b) => (a.atualizadoEm < b.atualizadoEm ? 1 : a.atualizadoEm > b.atualizadoEm ? -1 : 0))
}

/**
 * A jornada corrente — a ativa mais recente por atualizadoEm — ou undefined.
 * Mantida para retrocompatibilidade com telas que consom uma única jornada.
 */
export async function getJornadaCorrente(): Promise<Jornada | undefined> {
  const ativas = await listJornadasAtivas()
  return ativas[0]
}

/**
 * Cria uma jornada sem arquivar as existentes, permitindo multi-jornadas simultâneas.
 * Grava a jornada e o outbox na mesma transação atômica.
 */
export async function criarJornada(input: {
  nome: string
  tipo: JornadaTipo
  escopo: string
  inicioOrdem: number
  fimOrdem?: number
  contaDesde: string | null
}): Promise<Jornada> {
  const now = new Date().toISOString()
  const nova: Jornada = {
    id: crypto.randomUUID(),
    // Trunca no ponto de escrita: o Worker rejeita o lote inteiro acima do
    // teto, e um item ruim travaria o outbox para sempre.
    nome: input.nome.slice(0, LIMITE_NOME),
    tipo: input.tipo,
    escopo: input.escopo,
    inicioOrdem: input.inicioOrdem,
    fimOrdem: input.fimOrdem,
    contaDesde: input.contaDesde,
    criadoEm: now,
    atualizadoEm: now,
    arquivadaEm: null,
    concluidaEm: null,
  }

  const d = await db()
  const tx = d.transaction(['jornadas', 'outbox'], 'readwrite')
  const store = tx.objectStore('jornadas')
  const outbox = tx.objectStore('outbox')

  await store.put(nova)
  await outbox.put({ kind: 'jornada', jornada: nova, apagadoEm: null } as OutboxItem)
  await tx.done
  return nova
}

/**
 * Arquiva uma jornada individualmente por ID.
 */
export async function arquivarJornada(id: string): Promise<Jornada | undefined> {
  return atualizarJornada(id, { arquivadaEm: new Date().toISOString() })
}

export async function atualizarJornada(
  id: string,
  patch: Partial<Pick<Jornada, 'nome' | 'contaDesde' | 'arquivadaEm' | 'concluidaEm'>>,
): Promise<Jornada | undefined> {
  const d = await db()
  const tx = d.transaction(['jornadas', 'outbox'], 'readwrite')
  const store = tx.objectStore('jornadas')
  const atual = await store.get(id)
  if (!atual) {
    await tx.done
    return undefined
  }
  const nova: Jornada = {
    ...atual,
    ...patch,
    nome: (patch.nome ?? atual.nome).slice(0, LIMITE_NOME),
    atualizadoEm: new Date().toISOString(),
  }
  await store.put(nova)
  await tx.objectStore('outbox').put({
    kind: 'jornada',
    jornada: nova,
    apagadoEm: null,
  } as OutboxItem)
  await tx.done
  return nova
}

export async function applyRemoteJornadas(
  items: (Jornada & { apagadoEm: string | null })[],
): Promise<number> {
  const d = await db()
  let aplicadas = 0
  for (const item of items) {
    const local = await d.get('jornadas', item.id)
    if (!remoteWinsLocal(item.atualizadoEm, local?.atualizadoEm)) continue
    if (item.apagadoEm) {
      // Lápide de linha que já não existe aqui não muda nada, e reentrega de
      // lápide é rotina no pull — contar isso acordaria as telas por nada.
      if (!local) continue
      await d.delete('jornadas', item.id)
      aplicadas++
    } else {
      const { apagadoEm: _apagadoEm, ...jornada } = item
      await d.put('jornadas', jornada)
      aplicadas++
    }
  }
  return aplicadas
}

// ---------------------------------------------------------------------------
// Roadmap (v7): progresso LOCAL dos nós, sem login na V1 (PRD §5.3).
//
// Só o estado leve do nó vive aqui (status + reflexão). A contagem de
// perícopes-âncora lidas é DERIVADA da store `progresso` (ver roadmap.ts) —
// nunca salva duas vezes. Nenhum item entra no outbox na V1: o sync em nuvem
// é a Fase 2 (migration 0013 + outbox), e cada registro já carrega
// `atualizadoEm` em ISO canônico pronto para o LWW de lá.
// ---------------------------------------------------------------------------

export async function getRoadmapProgresso(noSlug: string): Promise<RoadmapProgresso | undefined> {
  return (await db()).get('roadmap_progresso', noSlug)
}

export async function listRoadmapProgressoPorTrilha(trilhaSlug: string): Promise<RoadmapProgresso[]> {
  return (await db()).getAllFromIndex('roadmap_progresso', 'by-trilha', trilhaSlug)
}

/**
 * Grava o estado de um nó preservando o que o gesto não menciona: mudar o
 * status nunca apaga a reflexão, e salvar a reflexão nunca muda o status.
 * `concluidoEm` é carimbado só na transição para `concluido` (e limpo ao
 * sair dele) — é a única data de conclusão que existe por nó.
 */
export async function upsertRoadmapProgresso(
  noSlug: string,
  trilhaSlug: string,
  patch: { status?: RoadmapNoStatus; reflexaoNota?: string },
): Promise<RoadmapProgresso> {
  const d = await db()
  const anterior = await d.get('roadmap_progresso', noSlug)
  const agora = new Date().toISOString()
  const status = patch.status ?? anterior?.status ?? 'nao_iniciado'
  const linha: RoadmapProgresso = {
    noSlug,
    trilhaSlug,
    status,
    reflexaoNota: patch.reflexaoNota ?? anterior?.reflexaoNota ?? '',
    concluidoEm:
      status === 'concluido'
        ? anterior?.status === 'concluido' && anterior.concluidoEm
          ? anterior.concluidoEm
          : agora
        : null,
    atualizadoEm: agora,
  }
  await d.put('roadmap_progresso', linha)
  return linha
}
