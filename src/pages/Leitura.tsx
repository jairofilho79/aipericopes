import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { tokens, type SecaoAlvos } from '../lib/alinhar-narracao'
import NarracaoPlayer, { type NarracaoPlayerHandle } from '../components/NarracaoPlayer'
import { secaoDoChip } from '../lib/narracao-controles'
import LeituraTopo from '../components/LeituraTopo'
import SectionChips from '../components/SectionChips'
import { SkeletonLeitura } from '../components/Skeleton'
import VerseActions from '../components/VerseActions'
import DitarBotao from '../components/DitarBotao'
import { TempoEstimado } from '../components/TempoEstimado'
import ExplicacaoIaModal from '../components/ExplicacaoIaModal'
import AtivarIaModal from '../components/AtivarIaModal'
import AbaConversarIa from '../components/AbaConversarIa'
import AbaLouvores from '../components/AbaLouvores'
import ReferenciasSheet from '../components/ReferenciasSheet'
import AbaReferencias from '../components/AbaReferencias'
import { obterCitacoesParaVersiculos } from '../lib/louvores'
import { estadoDeContexto, origemDaReferencia, origemRoadmap, qsDeContexto } from '../lib/contexto-leitura'
import { carregarNo, urlDoNo } from '../lib/roadmap'
import { chamadasPorPalavra, pontosDeChamada, type Chamada, type PontoDeChamada } from '../lib/chamadas-texto'
import { contarReferencias, obterReferenciasDaPericope, type NotaReferencia } from '../lib/referencias'
import { authClient } from '../lib/auth-client'
import { criarConversa, obterChaveIa } from '../lib/ia-client'
import {
  IconeAnotar,
  IconeCheck,
  IconeCompartilhar,
  IconeFaisca,
  IconeDesvincular,
  IconeEstrela,
  IconeFones,
  IconeLapis,
  IconeLivroAberto,
  IconeLixeira,
  IconeNotaMusical,
  IconeSetaDireita,
  IconeSetaEsquerda,
  IconeTopicos,
} from '../components/icones'
import {
  anteriorNoTestamento,
  getPericope,
  loadIndex,
  posicaoNoLivro,
  proximoPassoDeLeitura,
  refLabel,
} from '../lib/content'
import { paragraphize, alvosDaResenha, MAX_PARAGRAFOS } from '../lib/paragraphize'
import { readingMinutes } from '../lib/reading-time'
import { textoSobrescrito } from '../lib/sobrescrito'
import { useWakeLock } from '../lib/use-wake-lock'
import { groupCorrido, parseTexto, type VerseBlock } from '../lib/parse-texto'
import {
  blocoDeRolagem,
  fracaoLida,
  refNoContexto,
  seletorDaPosicao,
} from '../lib/posicao-restauracao'
import { useSwipeNav } from '../lib/use-swipe-nav'
import { useKeyboardNav } from '../lib/use-keyboard-nav'
import { useReadingPrefs } from '../lib/use-reading-prefs'
import {
  clearPosicao,
  concluirProgresso,
  deleteAnotacao,
  desmarcarProgresso,
  destaqueId,
  enqueuePosicao,
  getJornada,
  getPosicao,
  getProgresso,
  listAnotacoes,
  listDestaques,
  removeDestaque,
  saveAnotacao,
  setDestaque,
  setParaReler,
  setPosicaoLocal,
  setProgresso,
} from '../lib/user-db'
import { rotaDaJornada } from '../lib/jornadas'
import { getVerseFocus, setVerseFocus } from '../lib/verse-highlight'
import { nextSelection, parseVerseRef, rangeLabel, rangeRef, verseRefLabel, versesInRange, type VerseSelection } from '../lib/verse-range'
import { getContextoAberto, setContextoAberto } from '../lib/contexto-collapse'
import { inserirNoCursor, substituirTrecho } from '../lib/ditado'
import type { Anotacao, DestaqueCor, Jornada, Pericope, Progresso, ProgressoStatus } from '../lib/types'
import { useSyncRefresh } from '../lib/use-sync-refresh'
import { testamentLabel, testamentOf } from '../lib/testament'

type NotesTab = 'anotacoes' | 'topicos' | 'conversar' | 'louvores' | 'referencias'
type Vizinha = { ordem: number; titulo: string; narrado: boolean; rota?: string }

function encontrarFaixasJesus(texto: string, frases?: string[]): { start: number; end: number }[] {
  if (!frases || frases.length === 0) return []
  const faixas: { start: number; end: number }[] = []
  let buscaDesde = 0
  for (const f of frases) {
    if (!f) continue
    let idx = texto.indexOf(f, buscaDesde)
    if (idx === -1) {
      idx = texto.indexOf(f)
    }
    if (idx !== -1) {
      faixas.push({ start: idx, end: idx + f.length })
      buscaDesde = idx + f.length
    }
  }
  return faixas.sort((a, b) => a.start - b.start)
}

/** A letrinha de referência cruzada. O glifo vem do CSS (`data-letra`), não do DOM: não é copiado, lido nem tokenizado. */
function ChamadaRef({ letra }: { letra: string }) {
  return <span className="ref-callout" data-letra={letra} aria-hidden="true" />
}

/**
 * Texto sem narração, fatiado nos limites das palavras de Jesus e nas letrinhas.
 * A letrinha nunca fica dentro do span vermelho: cada trecho tem o seu span.
 */
function fatiarTexto(
  texto: string,
  faixas: { start: number; end: number }[],
  pontos: PontoDeChamada[],
): ReactNode[] {
  const cortes = new Set<number>([0, texto.length])
  for (const f of faixas) {
    cortes.add(f.start)
    cortes.add(f.end)
  }
  for (const pt of pontos) cortes.add(pt.offset)
  const ordenados = [...cortes].sort((a, b) => a - b)
  const partes: ReactNode[] = []
  let proximoPonto = 0
  for (let i = 0; i < ordenados.length; i++) {
    const pos = ordenados[i]
    while (proximoPonto < pontos.length && pontos[proximoPonto].offset === pos) {
      partes.push(<ChamadaRef key={`r-${proximoPonto}`} letra={pontos[proximoPonto].letra} />)
      proximoPonto++
    }
    const prox = ordenados[i + 1]
    if (prox === undefined) break
    const trecho = texto.slice(pos, prox)
    if (!trecho) continue
    const eJesus = faixas.some((f) => pos >= f.start && prox <= f.end)
    partes.push(
      eJesus ? (
        <span key={`j-${pos}`} className="palavra-jesus">
          {trecho}
        </span>
      ) : (
        trecho
      ),
    )
  }
  return partes
}

/**
 * Quebra em palavras só a unidade em fala — o resto da página fica com o nó de
 * texto único de sempre (ou spans coloridos para as Palavras de Jesus). O espaço
 * entre os spans é um nó de texto real: é o que faz "selecionar e copiar" continuar
 * devolvendo o versículo legível.
 */
function TextoFalado({
  texto,
  ativo,
  frasesJesus,
  chamadas,
}: {
  texto: string
  ativo: boolean
  frasesJesus?: string[]
  /** Letrinhas de referência cruzada deste versículo (só quando a preferência está ligada). */
  chamadas?: Chamada[]
}) {
  const faixas = useMemo(() => encontrarFaixasJesus(texto, frasesJesus), [texto, frasesJesus])
  const pontos = useMemo(() => pontosDeChamada(texto, chamadas), [texto, chamadas])

  if (!ativo) {
    if (faixas.length === 0 && pontos.length === 0) return <>{texto}</>
    return <>{fatiarTexto(texto, faixas, pontos)}</>
  }

  const todosTokens = tokens(texto)
  const depoisDaPalavra = chamadasPorPalavra(todosTokens.length, chamadas)
  let offset = 0
  return (
    <>
      {/* `data-w` tem que numerar exatamente como `tokens()` — é a mesma
          função que produz o campo `palavras` do manifesto (via
          alinhar-narracao.ts), e as duas numerações precisam ser uma só.

          O espaço separador vai DENTRO do span, no fim de cada palavra menos
          a última — e não entre os spans, que é onde ele estaria naturalmente.
          O motivo é o realce: ele é um fundo do span, então espaço fora de
          span é espaço que nenhuma luz alcança, e a luz piscava numa fresta
          escura a cada troca de palavra. Com os spans encostados, a palavra
          que sai encolhe para a direita enquanto a que entra cresce da
          esquerda, as duas metades se tocam na fronteira e o realce vira uma
          faixa contínua que desliza. O texto renderizado é o mesmo.

          A letrinha de referência entra dentro do span da palavra anterior,
          antes do espaço: não é palavra (não tem `data-w` nem texto no DOM) e
          fica colada à palavra, como na Bíblia impressa. */}
      {depoisDaPalavra.get(-1)?.map((l, i) => <ChamadaRef key={`r-ini-${i}`} letra={l} />)}
      {todosTokens.map((tk, k) => {
        const start = offset
        const end = offset + tk.length
        offset = end + 1
        const eJesus = faixas.some((f) => (start >= f.start && start < f.end) || (end > f.start && end <= f.end))
        return (
          <span
            data-w={k}
            key={k}
            className={eJesus ? 'palavra-jesus' : undefined}
          >
            {tk}
            {depoisDaPalavra.get(k)?.map((l, i) => <ChamadaRef key={`r-${i}`} letra={l} />)}
            {k < todosTokens.length - 1 ? ' ' : ''}
          </span>
        )
      })}
    </>
  )
}

function inlineBold(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  )
}

function TopicsView({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="topics-view">
      {lines.map((line, i) => {
        const t = line.trim()
        if (!t) return null
        if (/^[-*]\s+/.test(t)) {
          return (
            <p key={i} className="topic-bullet">
              {inlineBold(t.replace(/^[-*]\s+/, ''))}
            </p>
          )
        }
        return (
          <h3 key={i} className="topic-h">
            {inlineBold(t.replace(/^#+\s*/, ''))}
          </h3>
        )
      })}
    </div>
  )
}

/** Cabeçalhos falados do manifesto → os mesmos rótulos dos chips de seção. */
const ROTULO_DO_CABECALHO: Record<string, string> = {
  contexto: 'Contexto',
  texto: 'Texto',
  resenha: 'Resenha',
  // "As palavras do trecho" é seção própria no áudio, mas na tela ela fecha a
  // Resenha — e é a Resenha que o ouvinte vê nos chips.
  palavras: 'Resenha',
  reflexoes: 'Reflexões',
}

/**
 * O que a doca mostra estar tocando agora. Os ids vêm de `alinhar-narracao.ts`
 * e de `paragraphize.ts`, e nenhum deles é legível: esta é a tradução para
 * gente. Nunca devolve vazio — sem alvo alinhado, a referência da perícope já
 * responde "o que estou ouvindo".
 */
function rotuloDoAlvo(p: Pericope, falando: string | null): string {
  if (!falando) return refLabel(p)
  if (falando === 'titulo' || falando === 'referencia') return p.titulo_pericope_pt
  const cabecalho = falando.match(/^cabecalho-(.+)$/)
  if (cabecalho) return ROTULO_DO_CABECALHO[cabecalho[1]!] ?? refLabel(p)
  const capitulo = falando.match(/^cap-(\d+)$/)
  if (capitulo) return `Texto · Capítulo ${capitulo[1]}`
  const versiculo = falando.match(/^(\d+):(\d+)$/)
  if (versiculo) return `Texto · ${p.livro} ${versiculo[1]}:${versiculo[2]}`
  if (falando.startsWith('contexto-')) return 'Contexto'
  if (falando.startsWith('resenha-') || falando.startsWith('palavra-')) return 'Resenha'
  if (falando.startsWith('reflexao-')) return 'Reflexões'
  return refLabel(p)
}

/**
 * Um lado do pager: para onde ir e — quando existe narração lá — a opção de ir
 * OUVINDO, DENTRO do mesmo botão.
 *
 * Dois links, uma caixa: o título abre em silêncio, o play (faixa na ponta)
 * abre com `?ouvir=1` (o mesmo da Home). Separados no DOM porque HTML não
 * aninha `<a>` em `<a>`; juntos no desenho porque play solto ao lado lia como
 * gambiarra.
 *
 * Sem vizinha o lado NÃO desaparece: fica o motivo, desabilitado. O vão vazio
 * ao lado do "próxima" parecia botão que não carregou — e, pior, fazia par com
 * o CTA laranja de cima, como se os dois fossem uma dupla.
 */
function PagerLado({
  v,
  proxima,
  fim,
  primario = false,
}: {
  v: Vizinha | null
  proxima: boolean
  /** Aviso de ponta: "Primeira do Velho Testamento". */
  fim: string
  /** Perícope concluída: o caminho para a frente vira o botão laranja. */
  primario?: boolean
}) {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  // ponytail: carrega o contexto (jornada, mock e a origem de uma referência)
  // pra o botão de voltar continuar apontando pro lugar certo.
  const qsVoltar = qsDeContexto(searchParams)
  const estado = estadoDeContexto(location.state, searchParams)
  const comQs = (base: string) => {
    if (!qsVoltar) return base
    return base.includes('?') ? `${base}&${qsVoltar}` : `${base}?${qsVoltar}`
  }

  if (!v) {
    return (
      <button type="button" className="ghost pager-fim" disabled>
        {fim}
      </button>
    )
  }
  const seta = proxima ? <IconeSetaDireita size={14} /> : <IconeSetaEsquerda size={14} />
  const ariaNav = `${proxima ? 'Próxima' : 'Anterior'}: ${v.titulo}`
  const tituloAtalho = `Atalho: ${proxima ? '→' : '←'}`
  // Com narração a borda é do `.pager-lado`; sem, o link carrega ghost/cta.
  const destinoUrl = v.rota ?? `/leitura/${v.ordem}`
  const chrome = v.narrado ? '' : primario ? ' cta' : ' ghost'
  const linkNav = (
    <Link
      className={`pager-link${proxima ? ' pager-next' : ''}${chrome}`}
      aria-label={ariaNav}
      title={tituloAtalho}
      to={comQs(destinoUrl)}
      state={estado}
    >
      {!proxima && !v.narrado && seta}
      <span>{v.titulo}</span>
      {proxima && !v.narrado && seta}
    </Link>
  )
  if (!v.narrado) return linkNav
  // Fones na borda da direção: antes no "anterior", depois no "próxima".
  const ouvirUrl = v.rota ? `${v.rota}?ouvir=1` : `/leitura/${v.ordem}?ouvir=1`
  const ouvir = (
    <Link
      className="pager-ouvir"
      to={comQs(ouvirUrl)}
      state={estado}
      aria-label={`Ouvir ${v.titulo}`}
      title="Ouvir"
    >
      <IconeFones size={18} />
    </Link>
  )
  return (
    <div
      className={`pager-lado${proxima ? ' pager-lado-proxima' : ''}${primario ? ' pager-lado-primario' : ''}`}
    >
      {proxima ? (
        <>
          {linkNav}
          <span className="pager-ribbon" aria-hidden="true">
            {seta}
          </span>
          {ouvir}
        </>
      ) : (
        <>
          {ouvir}
          <span className="pager-ribbon" aria-hidden="true">
            {seta}
          </span>
          {linkNav}
        </>
      )}
    </div>
  )
}

export default function Leitura() {
  const { ordem: ordemParam } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const rootRef = useRef<HTMLElement>(null)
  const pagerRef = useRef<HTMLElement>(null)
  const notaRef = useRef<HTMLTextAreaElement>(null)
  const ordem = Number(ordemParam)
  const verseParam = searchParams.get('v')
  const jornadaId = searchParams.get('jornadaId')
  const [jornadaAtiva, setJornadaAtiva] = useState<Jornada | null>(null)
  // Chegou por uma referência cruzada: de onde (para o botão de voltar) e em que
  // jornada a origem estava (só para nomear o destino "Jornada", sem mexer na rota).
  const origemOrdem = origemDaReferencia(searchParams)?.ordem ?? null
  const origemVersiculo = origemDaReferencia(searchParams)?.versiculoId ?? null
  // Chegou por uma perícope-âncora do Roadmap: barra discreta volta à pergunta.
  const retornoRoadmap = origemRoadmap(searchParams)
  const [perguntaRoadmap, setPerguntaRoadmap] = useState<string | null>(null)
  useEffect(() => {
    if (!retornoRoadmap) {
      setPerguntaRoadmap(null)
      return
    }
    let vivo = true
    void carregarNo(retornoRoadmap.noSlug)
      .then((no) => vivo && setPerguntaRoadmap(no?.perguntaGuia ?? null))
      .catch(() => vivo && setPerguntaRoadmap(null))
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retornoRoadmap?.trilhaSlug, retornoRoadmap?.noSlug])
  const jid = searchParams.get('jid')
  const [origemRotulo, setOrigemRotulo] = useState<string | null>(null)
  const [jornadaDaOrigem, setJornadaDaOrigem] = useState<Jornada | null>(null)
  const [p, setP] = useState<Pericope | null>(null)
  const [prev, setPrev] = useState<Vizinha | null>(null)
  const [next, setNext] = useState<Vizinha | null>(null)
  // "N de M no livro", para o topo contextual. Anda junto com `p`, não com
  // `ordem`: zerá-lo antes da carga apagaria a posição da perícope que ainda
  // está na tela enquanto a próxima chega.
  const [posNoLivro, setPosNoLivro] = useState<{ n: number; m: number } | null>(null)
  const [status, setStatus] = useState<ProgressoStatus>('nao_iniciado')
  const [prog, setProg] = useState<Progresso | null>(null)
  const [notes, setNotes] = useState<Anotacao[]>([])
  const [draft, setDraft] = useState('')
  const [err, setErr] = useState('')
  const prefs = useReadingPrefs()
  const [selection, setSelection] = useState<VerseSelection | null>(null)
  const [barOpen, setBarOpen] = useState(false)
  const [destaques, setDestaques] = useState<Map<string, DestaqueCor>>(new Map())
  const [draftRef, setDraftRef] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmarId, setConfirmarId] = useState<string | null>(null)
  const [tab, setTab] = useState<NotesTab>('anotacoes')
  const { data: session } = authClient.useSession()
  const [temChaveIa, setTemChaveIa] = useState(false)
  const [modalExplicacaoIaAberto, setModalExplicacaoIaAberto] = useState(false)
  const [modalAtivarIaAberto, setModalAtivarIaAberto] = useState(false)

  useEffect(() => {
    if (session) {
      void obterChaveIa().then((c) => setTemChaveIa(!!c && c.status !== 'invalida'))
    } else {
      setTemChaveIa(false)
    }
  }, [session])
  const doneRef = useRef(false)
  // Espelha `p` para o listener de rolagem: evita reinscrever o `scroll` a
  // cada troca de skeleton → conteúdo (ver efeito de salvar posição abaixo).
  const pRef = useRef<Pericope | null>(null)
  // Último valor de `?v=` já rolado até — evita re-centralizar a cada toque
  // em versículo (ver efeito abaixo).
  const vAplicado = useRef<string | null>(null)
  // Rolagem automática cede à mão do usuário (ver efeito do realce).
  const cedeuAte = useRef(0)
  // Checkpoint só na 1ª abertura desta montagem (Continuar). No pager, topo.
  const checkpointAplicavel = useRef(true)
  // Handle do player: os chips de seção mandam o áudio para o cabeçalho falado.
  const playerRef = useRef<NarracaoPlayerHandle>(null)
  const [falando, setFalando] = useState<string | null>(null)
  const [contextoAberto, setContextoAbertoState] = useState(() => getContextoAberto())
  // Estado do controle compacto de narração no header: `narracaoUsada` mantém
  // o botão visível depois do primeiro play (pausou? o botão vira "continuar").
  const [tocandoNarracao, setTocandoNarracao] = useState(false)
  const [narracaoUsada, setNarracaoUsada] = useState(false)
  // Checkpoint de narração restaurado: o player posiciona o áudio aqui e o
  // play do usuário retoma do ponto salvo.
  const [tempoInicialNarracao, setTempoInicialNarracao] = useState<number | null>(null)
  // De QUAL perícope o checkpoint já foi lido do IndexedDB (com ou sem
  // resultado). O autoplay do `?ouvir=1` espera por isto: soltá-lo antes faria
  // o áudio começar do zero e saltar para o ponto salvo um instante depois.
  //
  // A ordem, e não um booleano: o `?ouvir=1` agora também chega do pager, ou
  // seja, de uma perícope para outra sem desmontar a página. Nesse caminho o
  // render seguinte ao clique já vê `ouvir=1` com o booleano ainda VERDADEIRO
  // da perícope anterior (quem o zera é o efeito de carga, que só roda depois)
  // — e o autoplay saía no áudio velho, gastando a única tentativa e limpando
  // a URL antes de o novo áudio existir. Comparar com `ordem` fecha essa
  // janela sem depender de ordem de efeitos.
  const [posicaoResolvida, setPosicaoResolvida] = useState<number | null>(null)
  // Espelhos para handlers que não podem renascer a cada render.
  const tocandoRef = useRef(false)
  // A rolagem automática da restauração dispara o observer de seções — a
  // janela de supressão impede que esse eco vire um checkpoint mais grosso
  // por cima do fino que acabou de ser restaurado.
  const supressaoSecaoAte = useRef(0)
  // Barra de progresso do header: pintada direto no DOM (CSS var), sem
  // setState — um render de página inteira por evento de scroll seria caro.
  const barraRef = useRef<HTMLDivElement>(null)

  // Memoizado: o parser roda uma vez por perícope, não a cada render — e os
  // handlers de seleção precisam dos blocos antes dos returns antecipados.
  const blocks = useMemo(() => (p ? parseTexto(p.texto) : []), [p])
  const selecionados = useMemo(
    () => (selection ? versesInRange(blocks, selection.start, selection.end) : []),
    [blocks, selection],
  )
  // Referências cruzadas da perícope. Guardadas COM a ordem a que pertencem: a
  // chave "cap:ver" se repete entre perícopes, e um mapa velho atribuiria
  // letrinhas ao versículo errado no instante da troca.
  const [refs, setRefs] = useState<{ ordem: number; porVerso: Map<string, NotaReferencia[]> } | null>(null)
  const [refSheet, setRefSheet] = useState<{ versiculoId: string; letra: string } | null>(null)
  const [versiculosFocoLouvores, setVersiculosFocoLouvores] = useState<typeof selecionados | null>(null)
  const [qtdCitacoesDiretas, setQtdCitacoesDiretas] = useState(0)
  const [versiculosFocoRefs, setVersiculosFocoRefs] = useState<typeof selecionados | null>(null)
  const [qtdReferenciasSelecao, setQtdReferenciasSelecao] = useState(0)

  useEffect(() => {
    if (!p || !selecionados.length) {
      setQtdCitacoesDiretas(0)
      return
    }
    let ativo = true
    obterCitacoesParaVersiculos(
      p.livro,
      selecionados.map((v) => ({ chapter: v.chapter, verse: v.verse })),
    ).then((cits) => {
      if (ativo) {
        setQtdCitacoesDiretas(cits.length)
      }
    })
    return () => {
      ativo = false
    }
  }, [p?.livro, selecionados])

  useEffect(() => {
    setRefSheet(null)
    if (!p) return
    let ativo = true
    void obterReferenciasDaPericope(p).then((lista) => {
      if (!ativo) return
      setRefs({
        ordem: p.ordem,
        porVerso: new Map(lista.map((r) => [`${r.capitulo}:${r.versiculo}`, r.notas])),
      })
    })
    return () => {
      ativo = false
    }
  }, [p])

  /** Letrinhas de um versículo; nada quando a preferência está desligada ou as referências são de outra perícope. */
  function chamadasDoVerso(id: string): NotaReferencia[] | undefined {
    if (!prefs.referencias || !p || refs?.ordem !== p.ordem) return undefined
    return refs.porVerso.get(id)
  }

  // Quantas notas de referência há nos versículos selecionados (contador do botão Refs).
  useEffect(() => {
    if (!p || !selecionados.length) {
      setQtdReferenciasSelecao(0)
      return
    }
    let ativo = true
    void contarReferencias(
      p.livro,
      selecionados.map((v) => ({ chapter: v.chapter, verse: v.verse })),
    ).then((n) => ativo && setQtdReferenciasSelecao(n))
    return () => {
      ativo = false
    }
  }, [p, selecionados])

  const primeiroCapitulo = useMemo(
    () => blocks.find((b) => b.kind === 'chapter'),
    [blocks],
  )
  const gruposCorrido = useMemo(
    () => (prefs.layout === 'corrido' ? groupCorrido(blocks) : []),
    [prefs.layout, blocks],
  )
  const primeiroGrupoComCapitulo = useMemo(
    () => gruposCorrido.find((g) => g.label !== null),
    [gruposCorrido],
  )
  // Minutos de leitura para leitor casual: usa o valor pré-calculado do catálogo
  // (ou calcula sobre o estudo completo se ainda não houver).
  const minutos = useMemo(() => (p ? (p.minutos ?? readingMinutes(p)) : 1), [p])
  // Os MESMOS parágrafos que a página mostra (paragraphize com os mesmos
  // limites) alimentam os alvos de alinhamento da narração das seções em
  // prosa.
  const parasContexto = useMemo(
    () => (p ? paragraphize(p.contexto_historico_literario, { maxParas: MAX_PARAGRAFOS.contexto }) : []),
    [p],
  )
  // A narração funde "Capítulo N." com o sobrescrito numa frase só e fecha
  // com ponto (o campo do catálogo não tem). O <TextoFalado> do sobrescrito e
  // o alvo de alinhamento abaixo usam ESTE texto — nunca `p.sobrescrito` cru —
  // para tela e áudio dizerem a mesma coisa. Ver `sobrescrito.ts`.
  const sobrescritoFalado = useMemo(
    () => (p?.sobrescrito ? textoSobrescrito(p.sobrescrito) : undefined),
    [p],
  )
  // A resenha alimenta DUAS seções: a prosa e as palavras do trecho. Na tela a
  // lista se distingue pela cor; no áudio não há cor, então ela é seção própria,
  // com cabeçalho falado. Os mesmos arrays daqui viram os alvos de alinhamento.
  const resenhaAlvos = useMemo(
    () => (p ? alvosDaResenha(p.resenha) : { prosa: [], palavras: [] }),
    [p],
  )
  // Os mesmos arrays que a página renderiza viram os alvos do alinhamento —
  // é isso que garante que o realce valide o que o olho vê.
  const secoesNarracao = useMemo<SecaoAlvos[]>(
    () => [
      { secao: 'contexto', alvos: parasContexto.map((t, i) => ({ id: `contexto-${i}`, texto: t })) },
      {
        secao: 'texto',
        // O sobrescrito é falado ANTES do versículo 1 (fundido com "Capítulo
        // N."), então entra como 1º alvo da seção — sem ele, o fluxo de
        // tokens do manifesto não bate com a tela e a seção inteira perde o
        // realce (Salmos 102 e as outras 119 perícopes com sobrescrito).
        alvos: [
          ...(sobrescritoFalado ? [{ id: 'sobrescrito', texto: sobrescritoFalado }] : []),
          ...blocks.filter((b): b is VerseBlock => b.kind === 'verse').map((b) => ({ id: b.id, texto: b.text })),
        ],
      },
      { secao: 'resenha', alvos: resenhaAlvos.prosa },
      { secao: 'palavras', alvos: resenhaAlvos.palavras },
      {
        secao: 'reflexoes',
        alvos: (p?.perguntas_reflexao ?? []).map((q, i) => ({ id: `reflexao-${i}`, texto: q })),
      },
    ],
    [parasContexto, blocks, resenhaAlvos, p, sobrescritoFalado],
  )

  async function refreshNotes() {
    setNotes(await listAnotacoes(ordem))
  }

  // Refresh estreito para o aviso de sync: mexe só no que vem do sync
  // (destaques, notas, status, pin e histórico) e não encosta em rascunho,
  // seleção nem barra de ações. O efeito grande de troca de perícope reseta
  // tudo isso — usá-lo aqui apagaria a anotação que o usuário está digitando
  // neste instante.
  useSyncRefresh(() => {
    void (async () => {
      try {
        const hl = await listDestaques(ordem)
        setDestaques(new Map(hl.map((d) => [d.verseId, d.cor])))
        // O IndexedDB já é a palavra final: o LWW resolveu quem ganhou antes
        // de o aviso sair.
        const prog = await getProgresso(ordem)
        setProg(prog ?? null)
        // status deriva do mesmo `prog` lido acima — badge e pin não podem
        // discordar sobre a mesma linha.
        const proximo = prog?.status ?? 'em_andamento'
        setStatus(proximo === 'nao_iniciado' ? 'em_andamento' : proximo)
        doneRef.current = proximo === 'concluido'
        await refreshNotes()
      } catch (e) {
        // Tropeço aqui é transitório e a próxima rodada de sync tenta de novo:
        // não vale trocar uma tela que funciona por um estado de erro.
        console.warn('[leitura] refresh pós-sync falhou', e)
      }
    })()
  })

  useEffect(() => {
    ;(async () => {
      doneRef.current = false
      // Ids de versículo são relativos ("cap:vers"): o mesmo `?v=` pode
      // valer para outra perícope, então a marca de "já rolei" não atravessa
      // a troca de perícope.
      vAplicado.current = null
      // Checkpoint e controle de narração também são por perícope.
      setTempoInicialNarracao(null)
      setPosicaoResolvida(null)
      setNarracaoUsada(false)
      try {
        const all = await loadIndex()
        const peri = await getPericope(ordem)
        if (!peri) {
          setErr('Perícope não encontrada')
          return
        }
        setP(peri)
        // Mesmo `all` que já serve prev/next: a posição no livro é uma conta
        // sobre o índice em memória, não um fetch novo.
        setPosNoLivro(posicaoNoLivro(all, peri.livro, ordem))
        const vizinha = (o: number | null): Vizinha | null => {
          if (o == null) return null
          const v = all.find((x) => x.ordem === o)
          return v ? { ordem: v.ordem, titulo: v.titulo_pericope_pt, narrado: v.narrado } : null
        }

        const obterProximaVizinha = (o: number): Vizinha | null => {
          const passo = proximoPassoDeLeitura(all, o)
          if (passo?.tipo === 'introducao') {
            return {
              ordem: passo.primeiraOrdem,
              titulo: `Introdução: ${passo.livro}`,
              narrado: false,
              rota: `/introducao/${passo.slug}`,
            }
          }
          if (passo?.tipo === 'pericope') {
            return vizinha(passo.ordem)
          }
          return null
        }

        if (jornadaId) {
          const j = await getJornada(jornadaId)
          if (j) {
            setJornadaAtiva(j)
            const rota = rotaDaJornada(j, all)
            const idx = rota.indexOf(ordem)
            const prevOrdem = idx > 0 ? rota[idx - 1] : null
            const nextOrdem = idx >= 0 && idx < rota.length - 1 ? rota[idx + 1] : null
            setPrev(vizinha(prevOrdem))
            setNext(vizinha(nextOrdem))
          } else {
            setJornadaAtiva(null)
            setPrev(vizinha(anteriorNoTestamento(all, ordem)))
            setNext(obterProximaVizinha(ordem))
          }
        } else {
          setJornadaAtiva(null)
          setPrev(vizinha(anteriorNoTestamento(all, ordem)))
          setNext(obterProximaVizinha(ordem))
        }

        // Rascunho, edição e confirmação zeram por TROCA DE PERÍCOPE, não por
        // mudança de `?v=`: navegar pelo chip de vínculo de uma anotação é
        // movimento dentro da mesma perícope e não pode apagar o que a pessoa
        // está escrevendo. Quem cuida do `?v=` é o efeito logo abaixo.
        setDraftRef(null)
        setEditingId(null)
        setConfirmarId(null)
        setDraft('')
        const hl = await listDestaques(ordem)
        setDestaques(new Map(hl.map((d) => [d.verseId, d.cor])))
        const prog = await getProgresso(ordem)
        setProg(prog ?? null)
        const next = prog?.status ?? 'em_andamento'
        setStatus(next === 'nao_iniciado' ? 'em_andamento' : next)
        if (prog?.status === 'concluido') doneRef.current = true
        if (!prog || prog.status === 'nao_iniciado') {
          await setProgresso(ordem, 'em_andamento')
        }
        await refreshNotes()
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Erro')
      }
    })()
  }, [ordem, jornadaId])

  useEffect(() => {
    if (origemOrdem === null) {
      setOrigemRotulo(null)
      return
    }
    let ativo = true
    void loadIndex()
      .then((todas) => {
        if (!ativo) return
        const o = todas.find((x) => x.ordem === origemOrdem)
        setOrigemRotulo(o ? `${o.livro}${origemVersiculo ? ` ${origemVersiculo}` : ''}` : null)
      })
      .catch(() => ativo && setOrigemRotulo(null))
    return () => {
      ativo = false
    }
  }, [origemOrdem, origemVersiculo])

  useEffect(() => {
    if (!jid || jornadaId) {
      setJornadaDaOrigem(null)
      return
    }
    let ativo = true
    void getJornada(jid)
      .then((j) => ativo && setJornadaDaOrigem(j ?? null))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [jid, jornadaId])

  // Foco do versículo: `?v=` na URL, senão o foco salvo da perícope. Fica
  // separado da carga acima porque muda muito mais vezes que a perícope — e
  // porque é síncrono: a carga é `async`, e se ela também mexesse em
  // `selection` sobrescreveria o que este efeito acabou de decidir.
  useEffect(() => {
    const fromQuery = verseParam && /^\d+:\d+$/.test(verseParam) ? verseParam : null
    const focus = fromQuery ?? getVerseFocus(ordem)
    // Restaurar foco seleciona só aquele versículo e NÃO abre a barra:
    // a barra é resposta a toque, não a navegação.
    setSelection(focus ? { start: focus, end: focus } : null)
    setBarOpen(false)
    setVersiculosFocoLouvores(null)
    setVersiculosFocoRefs(null)
    if (fromQuery) setVerseFocus(ordem, fromQuery)
  }, [ordem, verseParam])

  // Troca de perícope (pager/swipe/atalho): sobe na hora. O realce do título
  // não puxa o scroll, e o toque no pager suspendia o acompanhamento 10s.
  useEffect(() => {
    if (verseParam && /^\d+:\d+$/.test(verseParam)) return
    cedeuAte.current = 0
    window.scrollTo(0, 0)
  }, [ordem, verseParam])

  // Prioridade de rolagem ao abrir: ?v= na URL > checkpoint salvo > topo.
  // O checkpoint ancora num ELEMENTO (seção/versículo/alvo de narração), não
  // em pixels: sobrevive a troca de fonte, de layout e de aparelho — é o que
  // permite sincronizá-lo.
  useEffect(() => {
    if (!p || p.ordem !== ordem) return
    if (verseParam && /^\d+:\d+$/.test(verseParam)) {
      // `?v=` manda na rolagem e não há checkpoint a esperar aqui.
      setPosicaoResolvida(ordem)
      return
    }
    let vivo = true
    void (async () => {
      const pos = await getPosicao(ordem)
      if (!vivo) return
      // Pager: fica no topo (e narração do zero). Continuar (1ª carga) restaura.
      if (!pos || !checkpointAplicavel.current) {
        checkpointAplicavel.current = false
        setPosicaoResolvida(ordem)
        return
      }
      checkpointAplicavel.current = false
      // Nos dois setters juntos: o React comita o tempo inicial e a liberação
      // do autoplay no mesmo render, então o player nunca vê um sem o outro.
      if (pos.tipo === 'narracao') setTempoInicialNarracao(pos.tempo)
      setPosicaoResolvida(ordem)
      // Direto nos setters (idempotentes e estáveis) em vez de abrirContexto():
      // a função nasce de novo a cada render e entraria nas dependências.
      if (refNoContexto(pos.ref)) {
        setContextoAbertoState(true)
        setContextoAberto(true)
      }
      // A rolagem vai disparar o observer de seções: sem a supressão, o eco
      // gravaria um checkpoint de seção por cima do fino recém-restaurado.
      supressaoSecaoAte.current = Date.now() + 2500
      // Um quadro de espera: se o Contexto acabou de abrir, o alvo ainda não
      // tem caixa de layout neste commit.
      requestAnimationFrame(() => {
        if (!vivo) return
        const el = document.querySelector<HTMLElement>(seletorDaPosicao(pos))
        if (!el) return
        el.scrollIntoView({ block: blocoDeRolagem(pos), behavior: 'auto' })
        // Leve destaque de "você parou aqui": a animação CSS morre sozinha,
        // a classe sai depois para o próximo retorno poder pulsar de novo.
        el.classList.add('retomada-flash')
        window.setTimeout(() => el.classList.remove('retomada-flash'), 2100)
      })
    })()
    return () => {
      vivo = false
    }
  }, [ordem, p, verseParam])

  useEffect(() => {
    if (!selection || !p) return
    if (!(verseParam && /^\d+:\d+$/.test(verseParam))) return
    // Só rola uma vez por valor de `?v=`: sem isso, cada toque em versículo
    // muda `selection` e o efeito re-centraliza a tela no ?v= original.
    if (vAplicado.current === verseParam) return
    const el = document.querySelector('.verse-focus')
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    vAplicado.current = verseParam
  }, [selection, p, verseParam])

  useEffect(() => {
    pRef.current = p
  }, [p])

  // Barra de progresso do header: pinta a fração rolada direto na CSS var do
  // filete, um quadro por rajada de scroll (rAF), sem passar pelo React.
  // Enquanto a narração toca, quem manda na barra é o áudio (onProgresso).
  useEffect(() => {
    let quadro = 0
    const pintar = () => {
      quadro = 0
      if (tocandoRef.current) return
      const el = barraRef.current
      if (!el) return
      const fracao = fracaoLida(
        window.scrollY,
        window.innerHeight,
        document.documentElement.scrollHeight,
      )
      el.style.setProperty('--pct-lida', `${fracao * 100}%`)
      el.setAttribute('aria-valuenow', String(Math.round(fracao * 100)))
    }
    const onScroll = () => {
      if (!quadro) quadro = requestAnimationFrame(pintar)
    }
    pintar()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(quadro)
      window.removeEventListener('scroll', onScroll)
    }
    // `p` nas dependências: a fração inicial só está certa depois que o
    // conteúdo real deu altura à página (no skeleton ela seria 1).
  }, [ordem, p])

  const pintarBarra = useCallback((fracao: number) => {
    const el = barraRef.current
    if (!el) return
    el.style.setProperty('--pct-lida', `${fracao * 100}%`)
    el.setAttribute('aria-valuenow', String(Math.round(fracao * 100)))
  }, [])

  // ——— Checkpoint de leitura: eventos discretos, o último vence ———

  // 1/3 — a seção em leitura mudou (observer dos chips). Não grava com a
  // narração tocando (o alvo narrado é mais fino e já grava) nem no eco da
  // rolagem de restauração.
  const salvarSecaoAtiva = useCallback(
    (id: string) => {
      if (doneRef.current || !pRef.current) return
      if (tocandoRef.current) return
      if (Date.now() < supressaoSecaoAte.current) return
      void setPosicaoLocal(ordem, 'secao', id)
    },
    [ordem],
  )

  // 2/3 — o item narrado mudou: alvo + relógio do áudio, para o play seguinte
  // retomar do ponto. (O 3/3, versículo tocado, mora em selectVerse.)
  useEffect(() => {
    if (!falando || doneRef.current) return
    void setPosicaoLocal(ordem, 'narracao', falando, playerRef.current?.tempoAtual() ?? null)
  }, [falando, ordem])

  // O outbox só recebe o checkpoint ao SAIR (aba escondida, pagehide, troca
  // de rota/perícope) — uma linha por perícope, upsert idempotente. É a
  // exceção deliberada ao "linha + outbox juntos" das outras entidades: os
  // eventos acima são frequentes demais para encher o outbox.
  useEffect(() => {
    const subir = () => void enqueuePosicao(ordem)
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') subir()
    }
    document.addEventListener('visibilitychange', aoEsconder)
    window.addEventListener('pagehide', subir)
    return () => {
      document.removeEventListener('visibilitychange', aoEsconder)
      window.removeEventListener('pagehide', subir)
      subir()
    }
  }, [ordem])

  const onTocandoNarracao = useCallback(
    (tocando: boolean) => {
      tocandoRef.current = tocando
      setTocandoNarracao(tocando)
      if (tocando) {
        setNarracaoUsada(true)
      } else {
        // pausou: a barra volta a mostrar o scroll sem esperar o próximo gesto
        pintarBarra(
          fracaoLida(window.scrollY, window.innerHeight, document.documentElement.scrollHeight),
        )
      }
    },
    [pintarBarra],
  )

  const onProgressoNarracao = useCallback(
    (fracao: number) => {
      pintarBarra(fracao)
    },
    [pintarBarra],
  )

  // `?ouvir=1` é o botão "Ouvir" da Home: intenção de UMA vez. Sai da URL na
  // tentativa (deu certo ou não), senão recarregar a página ou voltar pelo
  // histórico faria a perícope tocar sozinha de novo. `replace` para o
  // histórico não ganhar uma entrada por causa disto.
  const querOuvir = searchParams.get('ouvir') === '1'
  const limparOuvir = useCallback(() => {
    setSearchParams(
      (atuais) => {
        const proximos = new URLSearchParams(atuais)
        proximos.delete('ouvir')
        return proximos
      },
      { replace: true },
    )
  }, [setSearchParams])

  const location = useLocation()
  const irParaVizinha = useCallback(
    (v: Vizinha) => {
      const qs = qsDeContexto(searchParams)
      const baseDestino = v.rota ?? `/leitura/${v.ordem}`
      const url = qs
        ? baseDestino.includes('?')
          ? `${baseDestino}&${qs}`
          : `${baseDestino}?${qs}`
        : baseDestino
      navigate(url, {
        state: estadoDeContexto(location.state, searchParams),
      })
    },
    [navigate, searchParams, location.state],
  )

  const irAnterior = useCallback(() => {
    if (prev) irParaVizinha(prev)
  }, [prev, irParaVizinha])

  const irProxima = useCallback(() => {
    if (next) irParaVizinha(next)
  }, [next, irParaVizinha])

  useSwipeNav(rootRef, { onPrev: irAnterior, onNext: irProxima, enabled: p !== null })
  useKeyboardNav({ onPrev: irAnterior, onNext: irProxima, enabled: p !== null })

  // Ler é o caso de uso: com a perícope aberta a tela fica acesa, sem toggle.
  useWakeLock(p !== null)

  // Realçar parágrafo escondido não serve para nada: se o contexto entra em
  // fala com a seção colapsada, ela abre.
  useEffect(() => {
    // O cabeçalho falado ("Contexto.") conta como entrar em fala: abrir aí
    // dá à seção o tempo do cabeçalho para ganhar caixa antes do 1º parágrafo.
    const emContexto = falando?.startsWith('contexto-') || falando === 'cabecalho-contexto'
    if (emContexto && !contextoAberto) {
      setContextoAbertoState(true)
      setContextoAberto(true)
    }
  }, [falando, contextoAberto])

  // A intenção do seek é mais recente que a de uma rolagem anterior: arrastar
  // a barra do player para ouvir um trecho vence a suspensão que uma rolagem
  // manual tenha armado.
  const onSeekNarracao = useCallback(() => {
    cedeuAte.current = 0
  }, [])

  // Rolagem automática cede à mão do usuário: qualquer rolagem que não veio
  // do scrollIntoView suspende o acompanhamento por 10s. NUNCA escutar
  // `scroll` aqui — o próprio scrollIntoView o dispara e desligaria o
  // acompanhamento para sempre no primeiro realce.
  useEffect(() => {
    // Sem exceção para gestos que nascem no player: o `target` de um
    // `touchmove` fica fixado no elemento do `touchstart`, então ignorar o que
    // vem de `.narracao` também ignoraria uma rolagem de página inteira cujo
    // dedo apenas pousou sobre ele — e a tela voltaria a ser puxada debaixo da
    // mão do leitor. Arrastar a barra do player já é resolvido pelo `onSeek`,
    // que zera a suspensão quando o seek termina.
    const ceder = () => {
      cedeuAte.current = Date.now() + 10_000
    }
    const tecla = (e: KeyboardEvent) => {
      if (['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) ceder()
    }
    window.addEventListener('wheel', ceder, { passive: true })
    window.addEventListener('touchmove', ceder, { passive: true })
    window.addEventListener('keydown', tecla)
    return () => {
      window.removeEventListener('wheel', ceder)
      window.removeEventListener('touchmove', ceder)
      window.removeEventListener('keydown', tecla)
    }
  }, [])

  useEffect(() => {
    // Ouvir continua, mas a rolagem cede quando o leitor está interagindo:
    // barra de ações aberta, nota em edição ou vínculo de versículo pendente
    // são sinais de que a tela não pode ser puxada de baixo dos dedos dele.
    if (!falando || barOpen || editingId || draftRef) return
    if (Date.now() < cedeuAte.current) return
    // Títulos em fala carregam `data-fala-id`, não `data-verse-id`: esse
    // atributo é das unidades de texto realçáveis (versículo, parágrafo,
    // pergunta), e um <h1> não é uma delas.
    const el = document.querySelector<HTMLElement>(
      `[data-verse-id="${falando}"], [data-fala-id="${falando}"]`,
    )
    if (!el) return
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    el.scrollIntoView({ block: 'center', behavior: reduzido ? 'auto' : 'smooth' })
    // `contextoAberto` entra aqui porque o efeito que abre a seção Contexto
    // ao entrar em fala roda no mesmo commit, mas o DOM só ganha caixa de
    // layout no render seguinte: sem esta dependência, o scrollIntoView de
    // cima teria rodado cedo demais e não rodaria de novo.
  }, [falando, barOpen, editingId, draftRef, contextoAberto])

  async function onSaveNote(e: FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    try {
      await saveAnotacao(ordem, draft.trim(), editingId ?? undefined, draftRef)
      setDraft('')
      setDraftRef(null)
      setEditingId(null)
      await refreshNotes()
    } catch {
      flashAviso('Não foi possível salvar agora')
    }
  }

  /**
   * O texto ditado entra onde o cursor estava (ou no lugar da seleção), e o
   * foco volta pro textarea com o cursor logo depois — a pessoa revisa e
   * salva como sempre; nada é gravado sozinho. Lê `el.value` em vez de
   * `draft`: a transcrição chega segundos depois do render que criou este
   * callback, e o valor do elemento é sempre o atual.
   */
  function inserirDitado(trecho: string) {
    const el = notaRef.current
    const atual = el?.value ?? draft
    const inicio = el?.selectionStart ?? atual.length
    const fim = el?.selectionEnd ?? atual.length
    const { texto, cursor } = inserirNoCursor(atual, inicio, fim, trecho)
    setDraft(texto)
    // Depois do commit do React, senão o setSelectionRange cai no valor velho.
    window.setTimeout(() => {
      el?.focus()
      el?.setSelectionRange(cursor, cursor)
    }, 0)
  }

  /**
   * A revisão por IA chega segundos depois do ditado: troca o trecho que
   * entrou (do fim para o começo, que é onde ele está) pela versão revisada.
   * Se a pessoa já mexeu nele, não está mais lá e nada acontece.
   */
  function aplicarRevisao(original: string, revisado: string) {
    const el = notaRef.current
    const r = substituirTrecho(el?.value ?? draft, original, revisado)
    if (!r) return
    setDraft(r.texto)
    window.setTimeout(() => {
      el?.focus()
      el?.setSelectionRange(r.cursor, r.cursor)
    }, 0)
  }

  function editarNota(n: Anotacao) {
    setEditingId(n.id)
    setDraft(n.texto)
    setDraftRef(n.verseRef ?? null)
    setConfirmarId(null)
    setTab('anotacoes')
  }

  function cancelarEdicao() {
    setEditingId(null)
    setDraft('')
    setDraftRef(null)
  }

  async function apagarNota(id: string) {
    try {
      await deleteAnotacao(id)
      setConfirmarId(null)
      if (editingId === id) cancelarEdicao()
      await refreshNotes()
    } catch {
      flashAviso('Não foi possível salvar agora')
    }
  }

  async function markDone() {
    await concluirProgresso(ordem)
    // Concluiu: o checkpoint morre (com lápide — sem ela o pull ressuscitaria)
    // e a próxima abertura começa do topo, como sempre foi.
    await clearPosicao(ordem)
    doneRef.current = true
    setStatus('concluido')
    setProg((await getProgresso(ordem)) ?? null)
    // O "próxima" do pager vira o CTA laranja agora — sem rolar, em celular ele
    // fica abaixo da dobra e a pessoa conclui sem achar por onde continuar.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pagerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      })
    })
  }

  async function desmarcar() {
    await desmarcarProgresso(ordem)
    doneRef.current = false
    setStatus('em_andamento')
    setProg((await getProgresso(ordem)) ?? null)
  }

  // Pin não-destrutivo: liga/desliga sem tocar em status nem histórico —
  // ao contrário de desmarcar, a jornada não regride.
  async function alternarReler() {
    await setParaReler(ordem, !prog?.paraReler)
    setProg((await getProgresso(ordem)) ?? null)
  }

  /**
   * Toque num versículo. A letrinha vive DENTRO do botão do versículo (um botão
   * dentro de botão é HTML inválido), então o toque nela chega aqui e é
   * reconhecido pelo alvo: abre as referências em vez de selecionar o versículo.
   */
  function aoTocarVersiculo(e: MouseEvent<HTMLElement>, id: string) {
    const letra = (e.target as HTMLElement).closest<HTMLElement>('.ref-callout')?.dataset.letra
    if (letra) {
      setRefSheet({ versiculoId: id, letra })
      setBarOpen(false)
      return
    }
    selectVerse(id)
  }

  function selectVerse(id: string) {
    setRefSheet(null)
    const prox = nextSelection(blocks, selection, id)
    setSelection(prox)
    setBarOpen(prox !== null)
    const verses = prox ? versesInRange(blocks, prox.start, prox.end) : []
    // "versículo em leitura" persistido continua sendo o PRIMEIRO da seleção.
    setVerseFocus(ordem, verses[0]?.id ?? null)
    // 3/3 do checkpoint: tocar num versículo é o gesto mais explícito de
    // "estou aqui" — só a seleção limpa não grava (fechar a barra não é mover-se).
    if (!doneRef.current && verses[0]) void setPosicaoLocal(ordem, 'versiculo', verses[0].id)
  }

  function flashAviso(msg: string) {
    setAviso(msg)
    window.setTimeout(() => setAviso(''), 1600)
  }

  function citacaoSelecao(): string {
    if (!p) return ''
    return `"${selecionados.map((v) => v.text).join(' ')}" (${rangeLabel(p, selecionados)}, NAA)`
  }

  async function copiarSelecao() {
    try {
      await navigator.clipboard.writeText(citacaoSelecao())
      flashAviso('Copiado ✓')
    } catch {
      flashAviso('Não foi possível copiar')
    }
  }

  async function compartilharSelecao() {
    if (navigator.share) {
      try {
        await navigator.share({ text: citacaoSelecao() })
        return
      } catch (e) {
        // cancelar o share nativo não é erro: some em silêncio
        if (e instanceof Error && e.name === 'AbortError') return
      }
    }
    await copiarSelecao()
  }

  async function compartilharPericope() {
    if (!p) return
    const url = `${window.location.origin}/leitura/${ordem}`
    const title = p.titulo_pericope_pt || refLabel(p)
    if (navigator.share) {
      try {
        await navigator.share({ title, url, text: title })
        return
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      flashAviso('Link copiado ✓')
    } catch {
      flashAviso('Não foi possível compartilhar')
    }
  }

  async function destacarSelecao(cor: DestaqueCor) {
    try {
      const proximos = new Map(destaques)
      for (const v of selecionados) {
        // Belt-and-suspenders: setDestaque já recusa ids fora do formato
        // "capitulo:versiculo", mas filtrar aqui evita que o Map de estado da UI
        // registre uma cor para um versículo que nunca foi de fato gravado.
        if (!/^\d+:\d+$/.test(v.id)) continue
        await setDestaque(ordem, v.id, cor)
        proximos.set(v.id, cor)
      }
      setDestaques(proximos)
    } catch {
      flashAviso('Não foi possível salvar agora')
    }
  }

  async function removerDestaqueSelecao() {
    try {
      const proximos = new Map(destaques)
      for (const v of selecionados) {
        if (!/^\d+:\d+$/.test(v.id)) continue
        await removeDestaque(destaqueId(ordem, v.id))
        proximos.delete(v.id)
      }
      setDestaques(proximos)
    } catch {
      flashAviso('Não foi possível salvar agora')
    }
  }

  function anotarSelecao() {
    setTab('anotacoes')
    setEditingId(null)
    setConfirmarId(null)
    setDraft('')
    setDraftRef(rangeRef(selecionados))
    setBarOpen(false)
    window.setTimeout(() => {
      const el = document.querySelector<HTMLTextAreaElement>('.note-form textarea')
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      el?.focus()
    }, 0)
  }

  function verLouvoresSelecao() {
    setVersiculosFocoLouvores(selecionados)
    setTab('louvores')
    setBarOpen(false)
    window.setTimeout(() => {
      const el = document.querySelector('.notes-tabs')
      el?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }, 0)
  }

  function verReferenciasSelecao() {
    setVersiculosFocoRefs(selecionados)
    setTab('referencias')
    setBarOpen(false)
    window.setTimeout(() => {
      document.querySelector('.notes-tabs')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }, 0)
  }

  function fecharBarra() {
    setBarOpen(false)
  }

  function abrirExplicacaoIa() {
    setModalExplicacaoIaAberto(true)
    setBarOpen(false)
  }

  async function iniciarPerguntaIa() {
    if (!p || selecionados.length === 0) return
    const primeiro = selecionados[0]
    const ultimo = selecionados[selecionados.length - 1]
    const [capIni, verIni] = primeiro.id.split(':').map(Number)
    const [capFim, verFim] = ultimo.id.split(':').map(Number)

    try {
      const conv = await criarConversa({
        escopo: 'selecao',
        pericopeOrdem: ordem,
        livro: p.livro,
        capituloInicio: capIni,
        versiculoInicio: verIni,
        capituloFim: capFim,
        versiculoFim: verFim,
        titulo: `Pergunta sobre ${p.livro} ${rangeLabel(p, selecionados)}`,
      })
      if (conv) {
        setBarOpen(false)
        navigate(`/ia/conversa/${conv.id}`)
      }
    } catch {
      flashAviso('Não foi possível iniciar a conversa')
    }
  }

  function abrirAtivarIa() {
    setModalAtivarIaAberto(true)
    setBarOpen(false)
  }

  function alternarContexto() {
    const proximo = !contextoAberto
    setContextoAbertoState(proximo)
    setContextoAberto(proximo)
  }

  function abrirContexto() {
    if (contextoAberto) return
    setContextoAbertoState(true)
    setContextoAberto(true)
  }

  // As duas saídas antecipadas montam o topo também. O header do App não
  // renderiza em /leitura/*, então sem ele um link velho (`/leitura/999999`) ou
  // uma falha de rede na primeira carga deixariam a página sem saída nenhuma
  // além do botão voltar do navegador — que num PWA standalone nem aparece.
  // Sem perícope na tela o topo não afirma livro nem posição: `p` pode ainda
  // guardar a perícope ANTERIOR (a carga não a limpa ao trocar de `ordem`), e
  // "1 de 45" de uma perícope que não está sendo lida é pior que nada.
  // O esqueleto não pede offset: `.top` é sticky e segue ocupando lugar no
  // fluxo, então o conteúdo continua começando embaixo dele.
  if (err)
    return (
      <>
        <LeituraTopo
          livro={null}
          posicao={null}
          onCompartilhar={() => void compartilharPericope()}
          jornadaNome={jornadaAtiva?.nome}
        />
        <p className="muted">{err}</p>
      </>
    )
  if (!p)
    return (
      <>
        <LeituraTopo
          livro={null}
          posicao={null}
          onCompartilhar={() => void compartilharPericope()}
          jornadaNome={jornadaAtiva?.nome}
        />
        <SkeletonLeitura />
      </>
    )

  const selecionadosIds = new Set(selecionados.map((v) => v.id))
  // Cor "atual" da seleção para os swatches (aria-pressed): só quando TODOS os
  // versículos selecionados compartilham a mesma cor — misto ou sem destaque
  // vira null, e nenhum swatch aparece marcado.
  const coresSelecionadas = new Set(selecionados.map((v) => destaques.get(v.id) ?? null))
  const corAtual: DestaqueCor | null =
    coresSelecionadas.size === 1 ? [...coresSelecionadas][0] : null

  function falaClass(base: string, id: string): string {
    if (falando !== id) return base
    return base ? `${base} prose-speaking` : 'prose-speaking'
  }

  // Títulos e subtítulos também são narrados ("Contexto.", "Capítulo 1."):
  // ganham um realce mais leve que o da unidade — a candeia passa por eles,
  // não para neles.
  function tituloClass(base: string, id: string): string {
    if (falando !== id) return base
    return base ? `${base} heading-speaking` : 'heading-speaking'
  }

  function verseClass(base: string, id: string): string {
    const cor = destaques.get(id)
    const foco = selecionadosIds.has(id) ? ' verse-focus' : ''
    const fala = falando === id ? ' verse-speaking' : ''
    return `${base}${foco}${fala}${cor ? ` verse-hl-${cor}` : ''}`
  }

  function verseAria(b: VerseBlock): string {
    if (!b.verse) return b.text.slice(0, 40)
    const cor = destaques.get(b.id)
    const marcas = [
      selecionadosIds.has(b.id) ? 'selecionado' : '',
      cor ? `destacado em ${cor}` : '',
    ]
      .filter(Boolean)
      .join(', ')
    return `Versículo ${b.chapter}:${b.verse}${marcas ? `, ${marcas}` : ''}`
  }

  const sobrescritoEl = p?.sobrescrito && sobrescritoFalado ? (
    /*
     * Sobrescrito do salmo: epígrafe fora da numeração que vem entre o
     * cabeçalho do capítulo ("Capítulo N.") e o versículo 1, na ordem falada
     * da narração ("Texto", "Capítulo 102", "Oração do aflito...", versículos).
     */
    <p
      className={falaClass('sobrescrito', 'sobrescrito')}
      data-fala-id="sobrescrito"
      data-verse-id="sobrescrito"
    >
      <TextoFalado texto={sobrescritoFalado} ativo={falando === 'sobrescrito'} />
    </p>
  ) : null

  return (
    // Fragmento, e não um filho do <article>: `LeituraTopo` é o `.top` desta
    // página (o header do App não renderiza em /leitura/*), e ele precisa do
    // MESMO bloco contentor que o header do App tinha para continuar sendo o
    // que era. Como irmão do <article>, o pai é `<main className="main">`,
    // cuja caixa de conteúdo é a mesma de `.shell` — então o full-bleed de
    // `.top` (`width: 100vw; margin-inline: calc(50% - 50vw)`) cai onde
    // sempre caiu, e o `position: sticky` vale pela página inteira.
    //
    // Dentro do <article> as duas coisas quebrariam: `.leitura` é a coluna de
    // papel (`max-width: var(--read-measure)`, padding próprio), então o
    // `calc(50% - 50vw)` mediria a partir de uma caixa estreita e descentrada,
    // e o sticky ficaria preso ao retângulo do artigo.
    <>
      <LeituraTopo
        livro={p.livro}
        posicao={posNoLivro}
        onCompartilhar={() => void compartilharPericope()}
        jornadaNome={jornadaAtiva?.nome ?? jornadaDaOrigem?.nome}
        origemRotulo={origemRotulo}
      />
      {/* `narracao-ativa` só existe para o CSS reservar, no fim do artigo, a
          folga da altura da doca: sem ela a doca cobriria as últimas perguntas
          de reflexão. */}
      <article
        className={narracaoUsada ? 'leitura narracao-ativa' : 'leitura'}
        ref={rootRef}
      >
        {retornoRoadmap && (
          <p className="roadmap-retorno">
            <Link to={urlDoNo(retornoRoadmap.trilhaSlug, retornoRoadmap.noSlug)}>
              ← Voltar à pergunta{perguntaRoadmap ? `: ${perguntaRoadmap}` : ''}
            </Link>
          </p>
        )}
        <h1 className={tituloClass('', 'titulo') || undefined} data-fala-id="titulo">
          {p.titulo_pericope_pt}
        </h1>
        <div className="ref-row">
          {/* A referência também é falada ("Mateus, capítulo 1, versículos 1 a
              17.") logo depois do título: acende na sua vez, como o <h1>. */}
          <p className={tituloClass('ref', 'referencia')} data-fala-id="referencia">
            <span>{refLabel(p)}</span>
            <span className="ref-sep" aria-hidden="true">
              ·
            </span>
            <TempoEstimado leitura={minutos} audio={p.audio_minutos} />
          </p>
        </div>

        <SectionChips
          ordem={p.ordem}
          onIr={(id) => {
            if (id === 'contexto') abrirContexto()
            // O chip rola a tela até a seção; com narração, o áudio vai junto
            // para o cabeçalho falado dela. O `seeked` que resulta zera a
            // suspensão de rolagem, então o acompanhamento volta a valer.
            const secao = secaoDoChip(id)
            if (secao) playerRef.current?.irParaSecao(secao)
          }}
          onSecaoAtiva={salvarSecaoAtiva}
          progresso={
            <div
              ref={barraRef}
              className="leitura-progresso"
              role="progressbar"
              aria-label={tocandoNarracao ? 'Progresso da narração' : 'Progresso da perícope'}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          }
        />

        {/* Este ponto do artigo é a casa do cartão "Ouvir esta perícope" (e
            dos três estados de indisponibilidade). A doca que o substitui
            depois do primeiro play é `position: fixed` e sai do fluxo daqui —
            nenhum ancestral cria bloco contentor, então ela mede a viewport. */}
        <NarracaoPlayer
          ref={playerRef}
          ordem={p.ordem}
          secoes={secoesNarracao}
          onAlvo={setFalando}
          onSeek={onSeekNarracao}
          tempoInicial={tempoInicialNarracao}
          onTocando={onTocandoNarracao}
          onProgresso={onProgressoNarracao}
          usada={narracaoUsada}
          alvoRotulo={rotuloDoAlvo(p, falando)}
          minutos={minutos}
          audioMinutos={p.audio_minutos}
          audioSegundos={p.audio_segundos}
          tocarAoCarregar={querOuvir && posicaoResolvida === ordem}
          onTentouTocar={limparOuvir}
        />

        <section className="block block-plain" id="contexto" tabIndex={-1}>
          {/* o realce vai no h2, não no botão: o botão é o controle, o título é o
              que a narração está lendo. */}
          <h2 className={tituloClass('collapse-h', 'cabecalho-contexto')} data-fala-id="cabecalho-contexto">
            <button
              type="button"
              className="collapse-btn"
              aria-expanded={contextoAberto}
              aria-controls="contexto-corpo"
              onClick={alternarContexto}
            >
              <span className={`collapse-chevron${contextoAberto ? ' open' : ''}`} aria-hidden>
                ▸
              </span>
              Contexto
            </button>
          </h2>
          <div id="contexto-corpo" hidden={!contextoAberto}>
            {parasContexto.map((para, i) => (
              <p key={i} className={falaClass('prose', `contexto-${i}`)} data-verse-id={`contexto-${i}`}>
                <TextoFalado texto={para} ativo={falando === `contexto-${i}`} />
              </p>
            ))}
          </div>
        </section>

        <section className="block block-plain" id="texto" tabIndex={-1}>
          <h2 className={tituloClass('', 'cabecalho-texto') || undefined} data-fala-id="cabecalho-texto">
            Texto
          </h2>
          <div className="texto-biblico">
            {prefs.layout === 'corrido'
              ? gruposCorrido.map((g, gi) => (
                  <div key={g.label ? `c-${g.chapter}` : `orfao-${gi}`} className="corrido-group">
                    {g.label && (
                      <h3 className={tituloClass('cap-label', `cap-${g.chapter}`)} data-fala-id={`cap-${g.chapter}`}>
                        {g.label}
                      </h3>
                    )}
                    {(g === primeiroGrupoComCapitulo || (!primeiroGrupoComCapitulo && gi === 0)) && sobrescritoEl}
                    <p className="corrido">
                      {g.verses.map((b) => (
                        <Fragment key={b.id}>
                          <button
                            type="button"
                            className={verseClass('verse-inline', b.id)}
                            data-verse-id={b.id}
                            aria-pressed={selecionadosIds.has(b.id)}
                            aria-label={verseAria(b)}
                            onClick={(e) => aoTocarVersiculo(e, b.id)}
                          >
                            {b.verse > 0 && <sup className="verse-num">{b.verse}</sup>}
                            <span className="verse-text">
                              <TextoFalado
                                texto={b.text}
                                ativo={falando === b.id}
                                frasesJesus={p?.palavras_jesus?.[b.id]}
                                chamadas={chamadasDoVerso(b.id)}
                              />
                            </span>
                          </button>{' '}
                        </Fragment>
                      ))}
                    </p>
                  </div>
                ))
              : (
                  <>
                    {!primeiroCapitulo && sobrescritoEl}
                    {blocks.map((b) =>
                      b.kind === 'chapter' ? (
                        <Fragment key={`c-${b.chapter}`}>
                          <h3
                            className={tituloClass('cap-label', `cap-${b.chapter}`)}
                            data-fala-id={`cap-${b.chapter}`}
                          >
                            {b.label}
                          </h3>
                          {b === primeiroCapitulo && sobrescritoEl}
                        </Fragment>
                      ) : (
                        <button
                          key={b.id}
                          type="button"
                          className={verseClass('verse', b.id)}
                          data-verse-id={b.id}
                          aria-pressed={selecionadosIds.has(b.id)}
                          aria-label={verseAria(b)}
                          onClick={(e) => aoTocarVersiculo(e, b.id)}
                        >
                          {b.verse > 0 && <sup className="verse-num">{b.verse}</sup>}
                          <span className="verse-text">
                            <TextoFalado
                              texto={b.text}
                              ativo={falando === b.id}
                              frasesJesus={p?.palavras_jesus?.[b.id]}
                                chamadas={chamadasDoVerso(b.id)}
                            />
                          </span>
                        </button>
                      ),
                    )}
                  </>
                )}
          </div>
        </section>

        <section className="block block-plain" id="resenha" tabIndex={-1}>
          <h2 className={tituloClass('', 'cabecalho-resenha') || undefined} data-fala-id="cabecalho-resenha">
            Resenha
          </h2>
          {resenhaAlvos.prosa.map((alvo) => (
            <p key={alvo.id} className={falaClass('prose', alvo.id)} data-verse-id={alvo.id}>
              <TextoFalado texto={alvo.texto} ativo={falando === alvo.id} />
            </p>
          ))}
          {resenhaAlvos.palavras.length > 0 && (
            <>
              <h3
                className={tituloClass('palavras-titulo', 'cabecalho-palavras') || undefined}
                data-fala-id="cabecalho-palavras"
              >
                As palavras do trecho
              </h3>
              <ul className="palavras-do-trecho">
                {resenhaAlvos.palavras.map((alvo) => (
                  <li key={alvo.id} className={falaClass('prose', alvo.id)} data-verse-id={alvo.id}>
                    <TextoFalado texto={alvo.texto} ativo={falando === alvo.id} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="block block-plain" id="reflexao" tabIndex={-1}>
          {/* a section chama-se `reflexao`, mas o manifesto chama a seção de
              `reflexoes` — o id do alvo segue o manifesto. */}
          <h2 className={tituloClass('', 'cabecalho-reflexoes') || undefined} data-fala-id="cabecalho-reflexoes">
            Reflexões
          </h2>
          <ol className="perguntas">
            {p.perguntas_reflexao.map((q, i) => (
              <li key={i} className={falaClass('', `reflexao-${i}`)} data-verse-id={`reflexao-${i}`}>
                <TextoFalado texto={q} ativo={falando === `reflexao-${i}`} />
              </li>
            ))}
          </ol>
        </section>

        <section className="block notes" id="notas">
          <div className="notes-tabs" role="tablist" aria-label="Anotações, tópicos, louvores, referências e conversa">
            {(
              [
                ['anotacoes', 'Anotações', <IconeAnotar key="a" size={16} />],
                ['topicos', 'Tópicos', <IconeTopicos key="t" size={16} />],
                ['louvores', 'Louvores', <IconeNotaMusical key="l" size={16} />],
                ['referencias', 'Referências', <IconeLivroAberto key="r" size={16} />],
                ['conversar', 'Conversar', <IconeFaisca key="c" size={16} />],
              ] as const
            ).map(([id, label, icone]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`notes-tab${tab === id ? ' active' : ''}`}
                onClick={() => setTab(id)}
              >
                {icone}
                <span>{label}</span>
              </button>
            ))}
          </div>

          {tab === 'anotacoes' && (
            <>
              <form onSubmit={onSaveNote} className="note-form">
                {draftRef && (
                  <p className="note-ref-row">
                    <span className="note-ref-chip">{verseRefLabel(p.abbrev, draftRef)}</span>
                    <button type="button" className="linkish" onClick={() => setDraftRef(null)}>
                      <IconeDesvincular size={14} />
                      Remover vínculo
                    </button>
                  </p>
                )}
                <textarea
                  ref={notaRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={4}
                  placeholder="Escreva pensamentos, orações, aplicações…"
                />
                <div className="note-form-actions">
                  <button type="submit">
                    <IconeCheck size={16} />
                    <span>{editingId ? 'Salvar alterações' : 'Salvar anotação'}</span>
                  </button>
                  {editingId && (
                    <button type="button" className="linkish" onClick={cancelarEdicao}>
                      Cancelar
                    </button>
                  )}
                  {/* Último da linha e encostado à direita (margin-left:auto no
                      CSS): o estado do ditado cresce para a esquerda e o
                      microfone nunca sai do lugar. */}
                  <DitarBotao onTexto={inserirDitado} onRevisao={aplicarRevisao} onAviso={flashAviso} />
                </div>
              </form>
              <ul className="note-list">
                {notes.map((n) => (
                  <li key={n.id}>
                    {n.verseRef && (
                      <Link
                        className="note-ref-chip"
                        to={`/leitura/${ordem}?v=${parseVerseRef(n.verseRef)?.start ?? ''}`}
                      >
                        {verseRefLabel(p.abbrev, n.verseRef)}
                      </Link>
                    )}
                    <p>{n.texto}</p>
                    <div className="note-item-actions">
                      {confirmarId === n.id ? (
                        <>
                          <span className="muted">Apagar mesmo?</span>
                          <button
                            type="button"
                            className="linkish"
                            onClick={() => void apagarNota(n.id)}
                          >
                            Sim
                          </button>
                          <button
                            type="button"
                            className="linkish"
                            onClick={() => setConfirmarId(null)}
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="linkish" onClick={() => editarNota(n)}>
                            <IconeLapis size={14} />
                            Editar
                          </button>
                          <button
                            type="button"
                            className="linkish"
                            onClick={() => setConfirmarId(n.id)}
                          >
                            <IconeLixeira size={14} />
                            Apagar
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {tab === 'topicos' &&
            (p.topicos_pregar ? (
              <TopicsView text={p.topicos_pregar} />
            ) : (
              <p className="muted">Ainda não gerado.</p>
            ))}

          {tab === 'louvores' && (
            <AbaLouvores
              pericope={p}
              versiculosFoco={versiculosFocoLouvores ?? undefined}
              onLimparVersiculosFoco={() => setVersiculosFocoLouvores(null)}
            />
          )}

          {tab === 'referencias' && (
            <AbaReferencias
              pericope={p}
              versiculosFoco={versiculosFocoRefs?.map((v) => ({ chapter: v.chapter, verse: v.verse }))}
              onLimparFoco={() => setVersiculosFocoRefs(null)}
            />
          )}

          {/* A porta para a IA é aba, não rodapé de "Anotações": solta ali
              embaixo ela aparecia debaixo dos dois painéis, sem pertencer a
              nenhum, e o prompt comprido empurrava a lista de notas.

              O que a tirou de aba antes era o NOME: chamava-se "Contexto", igual
              à seção histórico-literária lá em cima, significando outra coisa, e
              as duas na tela ao mesmo tempo. Com "Conversar" o problema não
              existe. Continua sendo a última das três porque conversar é o que
              se faz depois de ler. */}
          {tab === 'conversar' && (
            <AbaConversarIa pericope={p} logado={!!session} temChaveIa={temChaveIa} />
          )}

          <div className="actions">
            {status !== 'concluido' ? (
              <button type="button" className="cta" onClick={() => void markDone()}>
                <IconeCheck size={19} />
                Marcar como concluída
              </button>
            ) : (
              <>
                {/* Uma linha: "Concluída" com ícone é o próprio desmarcar (toque de
                    volta), estrela é só ícone. */}
                <div className="actions-linha">
                  <button
                    type="button"
                    className="ghost actions-concluir"
                    aria-pressed="true"
                    aria-label="Desmarcar como concluída"
                    title="Desmarcar como concluída"
                    onClick={() => void desmarcar()}
                  >
                    <IconeCheck size={17} />
                    Concluída
                  </button>
                  <button
                    type="button"
                    className="ghost actions-reler"
                    aria-pressed={prog?.paraReler ?? false}
                    aria-label={prog?.paraReler ? 'Desmarcar para reler' : 'Marcar para reler'}
                    title={prog?.paraReler ? 'Desmarcar para reler' : 'Marcar para reler'}
                    onClick={() => void alternarReler()}
                  >
                    <IconeEstrela size={18} preenchida={Boolean(prog?.paraReler)} />
                  </button>
                  <button
                    type="button"
                    className="ghost actions-compartilhar"
                    aria-label="Compartilhar perícope"
                    title="Compartilhar perícope"
                    onClick={() => void compartilharPericope()}
                  >
                    <IconeCompartilhar />
                  </button>
                </div>
                {prog && prog.historico.length > 0 && (
                  <p className="historico-leitura">
                    {prog.historico.length === 1 ? 'lida 1×' : `lida ${prog.historico.length}×`} ·{' '}
                    {prog.historico
                      .slice(0, 3)
                      .map((d) =>
                        new Date(d).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
                      )
                      .join(' · ')}
                  </p>
                )}
              </>
            )}
          </div>
          <nav ref={pagerRef} className="pager" aria-label="Navegação entre perícopes">
            <PagerLado
              v={prev}
              proxima={false}
              fim={jornadaAtiva ? 'Início da jornada' : `Primeira do ${testamentLabel(testamentOf(p))}`}
            />
            <PagerLado
              v={next}
              proxima
              fim={jornadaAtiva ? 'Fim da jornada' : `Última do ${testamentLabel(testamentOf(p))}`}
              primario={status === 'concluido'}
            />
          </nav>
        </section>

        {refSheet && p && refs?.ordem === p.ordem && refs.porVerso.has(refSheet.versiculoId) && (
          <ReferenciasSheet
            rotulo={`${p.livro} ${refSheet.versiculoId}`}
            origem={{ ordem: p.ordem, versiculoId: refSheet.versiculoId }}
            notas={refs.porVerso.get(refSheet.versiculoId) ?? []}
            letraInicial={refSheet.letra}
            onFechar={() => setRefSheet(null)}
          />
        )}

        {barOpen && selecionados.length > 0 && (
          <VerseActions
            label={rangeLabel(p, selecionados)}
            temDestaque={selecionados.some((v) => destaques.has(v.id))}
            corAtual={corAtual}
            aviso={aviso}
            temChaveIa={temChaveIa}
            logado={!!session}
            onCopiar={() => void copiarSelecao()}
            onCompartilhar={() => void compartilharSelecao()}
            onDestacar={(cor) => void destacarSelecao(cor)}
            onRemoverDestaque={() => void removerDestaqueSelecao()}
            onAnotar={anotarSelecao}
            onVerLouvores={verLouvoresSelecao}
            qtdLouvoresDiretos={qtdCitacoesDiretas}
            onVerReferencias={qtdReferenciasSelecao > 0 ? verReferenciasSelecao : undefined}
            qtdReferencias={qtdReferenciasSelecao}
            onExplicarIa={abrirExplicacaoIa}
            onPerguntarIa={() => void iniciarPerguntaIa()}
            onAtivarIa={abrirAtivarIa}
            onFechar={fecharBarra}
          />
        )}

        {selecionados.length > 0 && (
          <ExplicacaoIaModal
            aberto={modalExplicacaoIaAberto}
            onFechar={() => setModalExplicacaoIaAberto(false)}
            livro={p.livro}
            refLabel={rangeLabel(p, selecionados)}
            pericopeOrdem={ordem}
            capituloInicio={Number(selecionados[0].id.split(':')[0])}
            versiculoInicio={Number(selecionados[0].id.split(':')[1])}
            capituloFim={Number(selecionados[selecionados.length - 1].id.split(':')[0])}
            versiculoFim={Number(selecionados[selecionados.length - 1].id.split(':')[1])}
            versiculos={selecionados.map((v) => v.id)}
            trechoTexto={selecionados.map((v) => v.text).join('\n')}
          />
        )}

        <AtivarIaModal
          aberto={modalAtivarIaAberto}
          logado={!!session}
          onFechar={() => setModalAtivarIaAberto(false)}
        />
      </article>
    </>
  )
}
