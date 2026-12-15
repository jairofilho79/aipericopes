import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import BotaoVoltar from '../components/BotaoVoltar'
import {
  IconeFones,
  IconeLivroAberto,
  IconeSetaDireita,
  IconeVoltar,
} from '../components/icones'
import { IconeMusica, IconePausa, IconePlay, IconeSalto } from '../components/NarracaoPlayer'
import { tokens } from '../lib/alinhar-narracao'
import {
  carregarIntroducao,
  carregarManifestoIntroducao,
  obterPrimeiraPericopeDoLivro,
  urlAudioIntroducao,
  type IntroducaoLivroData,
  type ManifestoIntroducao,
  type SecaoIntroducao,
  type UnidadeManifestoIntroducao,
} from '../lib/introducoes'
import { formatarTempo } from '../lib/narracao-controles'
import { useKeyboardNav } from '../lib/use-keyboard-nav'
import { envoltoria, getTrilhaLigada, intervalosDeFala, setTrilhaLigada, type Ponto } from '../lib/trilha'
import { encerrar, parar, reagendar, silenciar, tocar } from '../lib/trilha-pista'

/** Camas próprias das introduções, uma por Testamento (publicadas junto da trilha-v1). */
const PREFIXO_CAMA_INTRO = 'trilha-v1'

export default function IntroducaoLivro() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const autoOuvir = searchParams.get('ouvir') === '1'
  const [intro, setIntro] = useState<IntroducaoLivroData | null>(null)
  const [primeiraOrdem, setPrimeiraOrdem] = useState<number | null>(null)
  const [manifesto, setManifesto] = useState<ManifestoIntroducao | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  // Áudio e reprodução
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [audioDisponivel, setAudioDisponivel] = useState<boolean | null>(null) // null = verificando
  const [tocando, setTocando] = useState(false)
  const [tempo, setTempo] = useState(0)
  const [duracao, setDuracao] = useState(0)
  const [arrastando, setArrastando] = useState(false)
  const [tempoArrasto, setTempoArrasto] = useState(0)
  const [secaoAtivaId, setSecaoAtivaId] = useState<string | null>(null)
  const [palavraAtiva, setPalavraAtiva] = useState<number | null>(null)
  const [trilha, setTrilha] = useState(getTrilhaLigada)

  // Carrega os dados da introdução, primeira perícope e verifica o áudio
  useEffect(() => {
    if (!slug) return
    const ac = new AbortController()
    setCarregando(true)
    setErro(null)
    setTocando(false)
    setTempo(0)
    setDuracao(0)
    setSecaoAtivaId(null)
    setPalavraAtiva(null)
    setAudioDisponivel(null)
    setAudioSrc(null)

    async function carregar() {
      try {
        const dados = await carregarIntroducao(slug!, ac.signal)
        if (!dados) {
          setErro('Introdução não encontrada para este livro.')
          setCarregando(false)
          return
        }
        setIntro(dados)

        // Busca primeira perícope para o CTA
        const primeira = await obterPrimeiraPericopeDoLivro(dados.livro || slug!)
        if (primeira) {
          setPrimeiraOrdem(primeira.ordem)
        }

        // Tenta buscar manifesto de áudio (da API do worker ou embutido no JSON da introdução)
        let man = await carregarManifestoIntroducao(slug!, ac.signal)
        if (!man && dados.audio?.unidades) {
          man = {
            slug: dados.slug,
            dur_total: dados.audio.duracao_segundos,
            unidades: dados.audio.unidades,
          }
        }
        if (man) {
          setManifesto(man)
          if (man.dur_total > 0) {
            setDuracao(man.dur_total)
          }
        }

        // Se o livro já tem manifesto de áudio gerado, o arquivo correspondente existe
        let finalAudioSrc: string | null = null
        if (dados.audio) {
          finalAudioSrc = `${import.meta.env.BASE_URL}data/introducoes/${dados.audio.arquivo || `${slug}.m4a`}`
        } else {
          // Verifica existência do arquivo de áudio via HEAD (tenta API e depois estático local)
          try {
            const apiAudioUrl = urlAudioIntroducao(slug!)
            const res = await fetch(apiAudioUrl, { method: 'HEAD', signal: ac.signal })
            if (res.ok) {
              finalAudioSrc = apiAudioUrl
            }
          } catch {
            // segue para fallback local
          }

          if (!finalAudioSrc) {
            try {
              const localAudioUrl = `${import.meta.env.BASE_URL}data/introducoes/${slug}.m4a`
              const resLocal = await fetch(localAudioUrl, { method: 'HEAD', signal: ac.signal })
              if (resLocal.ok) {
                finalAudioSrc = localAudioUrl
              }
            } catch {
              // áudio não disponível
            }
          }
        }

        setAudioSrc(finalAudioSrc)
        setAudioDisponivel(finalAudioSrc !== null)
      } catch {
        if (!ac.signal.aborted) {
          setErro('Não foi possível carregar a introdução do livro.')
        }
      } finally {
        if (!ac.signal.aborted) {
          setCarregando(false)
        }
      }
    }

    carregar()
    const audioEl = audioRef.current
    return () => {
      ac.abort()
      if (audioEl) {
        audioEl.pause()
      }
    }
  }, [slug])

  // Contagem de palavras e estimativa de tempo por seção
  const secoesIntervalos = useMemo(() => {
    if (!intro) return []
    const contagens = intro.secoes.map((s) => ({
      id: s.id,
      tokens: tokens(`${s.subtitulo} ${s.texto}`),
    }))
    const totalPalavras = contagens.reduce((acc, curr) => acc + curr.tokens.length, 0)
    let accInicio = 0
    return contagens.map((item) => {
      const durSec = duracao > 0 && totalPalavras > 0
        ? (item.tokens.length / totalPalavras) * duracao
        : 0
      const inicio = accInicio
      const fim = accInicio + durSec
      accInicio = fim
      return {
        id: item.id,
        inicio,
        fim,
        dur: durSec,
        numPalavras: item.tokens.length,
      }
    })
  }, [intro, duracao])

  const tksCanonico = useMemo(() => tokens(intro?.titulo_canonico || ''), [intro?.titulo_canonico])

  // Atualização de tempo e detecção da seção / palavra ativa
  const atualizarPosicao = useCallback(
    (tAudio: number) => {
      if (!intro) return
      // Adianto de 120ms para antecipar a fala e compensar latência visual/acústica
      const t = tAudio + 0.12

      // Caso 1: manifesto explícito com unidades
      if (manifesto && manifesto.unidades.length > 0) {
        const unidades = manifesto.unidades
        let u: UnidadeManifestoIntroducao | undefined
        for (let idx = 0; idx < unidades.length; idx++) {
          const uni = unidades[idx]
          const proxInicio = idx < unidades.length - 1 ? unidades[idx + 1].inicio : uni.inicio + uni.dur + 5.0
          if (t >= uni.inicio && t < proxInicio) {
            u = uni
            break
          }
        }

        if (u) {
          const alvoId = u.secao ?? u.id ?? null
          setSecaoAtivaId(alvoId)
          if (u.palavras && u.palavras.length > 0) {
            let wIdx = -1
            for (let k = 0; k < u.palavras.length; k++) {
              const p = u.palavras[k]
              const d = p.d ?? p.dur ?? 0.35
              const fimPalavra = p.i + d
              const proxInicio = k < u.palavras.length - 1 ? u.palavras[k + 1].i : fimPalavra + 0.35
              if (t >= p.i && t < Math.max(fimPalavra, proxInicio)) {
                wIdx = k
                break
              }
            }
            if (wIdx === -1 && t < u.palavras[0].i) {
              wIdx = 0
            }
            if (wIdx === -1 && t >= u.palavras[u.palavras.length - 1].i) {
              wIdx = u.palavras.length - 1
            }
            setPalavraAtiva(wIdx >= 0 ? wIdx : null)
          } else {
            setPalavraAtiva(null)
          }
          return
        }
      }

      // Caso 2: alinhamento proporcional por tamanho das seções (quando não há palavras)
      if (secoesIntervalos.length > 0 && duracao > 0) {
        const intSecao = secoesIntervalos.find((s) => t >= s.inicio && t < s.fim)
        if (intSecao) {
          setSecaoAtivaId(intSecao.id)
          if (intSecao.dur > 0 && intSecao.numPalavras > 0) {
            const tNaSecao = t - intSecao.inicio
            const progSecao = Math.max(0, Math.min(1, tNaSecao / intSecao.dur))
            const wIdx = Math.floor(progSecao * intSecao.numPalavras)
            setPalavraAtiva(wIdx)
          } else {
            setPalavraAtiva(null)
          }
          return
        }
      }

      setSecaoAtivaId(null)
      setPalavraAtiva(null)
    },
    [intro, manifesto, secoesIntervalos, duracao],
  )

  // Controles de áudio
  const alternarPlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (tocando) {
      audio.pause()
    } else {
      audio.play().catch(() => setTocando(false))
    }
  }, [tocando])

  const saltar = useCallback(
    (segundos: number) => {
      const audio = audioRef.current
      if (!audio) return
      const alvo = Math.max(0, Math.min(duracao || 0, audio.currentTime + segundos))
      audio.currentTime = alvo
      setTempo(alvo)
      atualizarPosicao(alvo)
    },
    [duracao, atualizarPosicao],
  )

  const mudarSeek = (novoTempo: number) => {
    setTempoArrasto(novoTempo)
    atualizarPosicao(novoTempo)
  }

  const aplicarSeek = (novoTempo: number) => {
    setArrastando(false)
    const audio = audioRef.current
    if (audio) {
      audio.currentTime = novoTempo
      setTempo(novoTempo)
      atualizarPosicao(novoTempo)
    }
  }

  const pularParaSecao = (secaoId: string) => {
    const audio = audioRef.current
    if (!audio || !duracao) return
    // Busca no manifesto
    if (manifesto) {
      const u = manifesto.unidades.find((uni) => (uni.secao ?? uni.id) === secaoId)
      if (u) {
        audio.currentTime = u.inicio
        setTempo(u.inicio)
        atualizarPosicao(u.inicio)
        if (!tocando) audio.play().catch(() => {})
        return
      }
    }
    // Busca na proporção
    const intSecao = secoesIntervalos.find((s) => s.id === secaoId)
    if (intSecao) {
      audio.currentTime = intSecao.inicio
      setTempo(intSecao.inicio)
      atualizarPosicao(intSecao.inicio)
      if (!tocando) audio.play().catch(() => {})
    }
  }

  // Cama instrumental do Testamento, por baixo da narração (mesma pista das perícopes).
  const camaIntro = intro
    ? intro.testamento === 'vt' || intro.testamento === 'antigo'
      ? 'introducao-vt'
      : 'introducao-nt'
    : null
  const pontosCama: Ponto[] = useMemo(
    () => {
      if (!manifesto) return []
      // Adapta o manifesto da introdução ao formato que a pista da trilha espera.
      const m = {
        ordem: 0,
        unidades: manifesto.unidades.map((u) => ({
          ...u,
          palavras: u.palavras?.map((w) => ({ ...w, d: w.d ?? w.dur ?? 0.35 })),
        })),
      } as unknown as Parameters<typeof intervalosDeFala>[0]
      return envoltoria(intervalosDeFala(m))
    },
    [manifesto],
  )
  useEffect(() => {
    if (!trilha || !camaIntro || !audioDisponivel) return
    if (!tocando) {
      if (audioRef.current?.ended) encerrar()
      else silenciar()
      return
    }
    let vivo = true
    void tocar(PREFIXO_CAMA_INTRO, camaIntro, pontosCama, audioRef.current?.currentTime ?? 0).then(() => {
      if (!vivo) silenciar()
    })
    return () => {
      vivo = false
    }
  }, [trilha, camaIntro, audioDisponivel, tocando, pontosCama])
  useEffect(() => {
    if (!trilha) parar()
  }, [trilha])
  useEffect(() => () => parar(), [slug])
  // Seek: reancora o ducking da cama no novo ponto da narração.
  useEffect(() => {
    if (trilha && tocando) reagendar(pontosCama, tempo)
    // só no seek/salto: `tempo` anda sozinho, mas reagendar é barato e idempotente
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrastando])

  // Navegação por teclado: Seta Direita inicia leitura do livro, Seta Esquerda volta
  const irParaComeco = useCallback(() => {
    if (primeiraOrdem !== null) {
      navigate(`/leitura/${primeiraOrdem}`)
    }
  }, [navigate, primeiraOrdem])

  const voltar = useCallback(() => {
    navigate(-1)
  }, [navigate])

  useKeyboardNav({
    onPrev: voltar,
    onNext: irParaComeco,
    enabled: !carregando && intro !== null,
  })

  // Auto-play quando acessado com ?ouvir=1
  useEffect(() => {
    if (autoOuvir && audioDisponivel && audioRef.current && !tocando) {
      audioRef.current
        .play()
        .then(() => setTocando(true))
        .catch(() => {
          // Autoplay pode exigir interação do usuário em certos navegadores
        })
    }
  }, [autoOuvir, audioDisponivel, tocando])

  // Loop de alta fidelidade (60 FPS) sincronizado com o áudio enquanto estiver tocando
  useEffect(() => {
    if (!tocando) return
    let animId: number
    const frame = () => {
      const audio = audioRef.current
      if (audio && !arrastando) {
        const cur = audio.currentTime
        atualizarPosicao(cur)
        setTempo(cur)
      }
      animId = requestAnimationFrame(frame)
    }
    animId = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(animId)
  }, [tocando, arrastando, atualizarPosicao])

  if (carregando) {
    return (
      <article className="introducao-pagina leitura">
        <div className="subpagina-topo">
          <BotaoVoltar to="/explorar" rotulo="Voltar para o Explorar" />
        </div>
        <div className="introducao-esqueleto" aria-busy="true">
          <span className="sr-only">Carregando introdução do livro…</span>
          <div className="skeleton" style={{ height: '2rem', width: '40%', marginBottom: '1rem' }} />
          <div className="skeleton" style={{ height: '3rem', width: '85%', marginBottom: '2rem' }} />
          <div className="skeleton" style={{ height: '10rem', width: '100%', marginBottom: '1.5rem' }} />
        </div>
      </article>
    )
  }

  if (erro || !intro) {
    return (
      <article className="introducao-pagina leitura">
        <div className="subpagina-topo">
          <BotaoVoltar to="/explorar" rotulo="Voltar para o Explorar" />
        </div>
        <div className="introducao-erro-container">
          <h2>Introdução não encontrada</h2>
          <p className="muted">{erro ?? 'Não foi possível carregar os dados desta introdução.'}</p>
          <Link to="/explorar" className="cta">
            <IconeVoltar size={18} />
            <span>Voltar ao Explorar</span>
          </Link>
        </div>
      </article>
    )
  }

  const cabecalhoAtivo = secaoAtivaId === 'cabecalho'
  const cabecalhoCanonicoFalando = cabecalhoAtivo && (palavraAtiva === null || palavraAtiva < tksCanonico.length)
  const cabecalhoSubtituloFalando = cabecalhoAtivo && palavraAtiva !== null && palavraAtiva >= tksCanonico.length
  const rotaExplorar = `/explorar?livro=${encodeURIComponent(intro.livro)}`
  const linkCap1 = primeiraOrdem !== null ? `/leitura/${primeiraOrdem}` : '/explorar'
  const tempoExibido = arrastando ? tempoArrasto : tempo
  const pct = duracao > 0 ? Math.min(100, Math.max(0, (tempoExibido / duracao) * 100)) : 0

  return (
    <article className="introducao-pagina leitura">
      {/* Elemento de áudio invisível */}
      {audioDisponivel && slug && (
        <audio
          ref={audioRef}
          src={audioSrc || urlAudioIntroducao(slug)}
          preload="metadata"
          onPlay={() => setTocando(true)}
          onPause={() => setTocando(false)}
          onEnded={() => {
            setTocando(false)
            setSecaoAtivaId(null)
            setPalavraAtiva(null)
          }}
          onLoadedMetadata={() => {
            if (audioRef.current && (!duracao || duracao <= 0)) {
              setDuracao(audioRef.current.duration)
            }
          }}
          onTimeUpdate={() => {
            if (!arrastando && audioRef.current) {
              const cur = audioRef.current.currentTime
              setTempo(cur)
              atualizarPosicao(cur)
            }
          }}
        />
      )}

      {/* Barra de Topo */}
      <div className="introducao-topo">
        <BotaoVoltar to={rotaExplorar} rotulo="Voltar para o Explorar" />
        <Link
          to={linkCap1}
          className="cta introducao-cta-topo"
          aria-label={`Iniciar Leitura de ${intro.livro} no Capítulo 1`}
        >
          <span>Iniciar Leitura (Capítulo 1)</span>
          <IconeSetaDireita size={16} />
        </Link>
      </div>

      {/* Cabeçalho Canônico Nobre */}
      <header className="introducao-header" data-fala-id="cabecalho">
        <div className="introducao-meta">
          <span className="introducao-testamento">
            {intro.testamento === 'vt' || intro.testamento === 'antigo'
              ? 'Antigo Testamento'
              : 'Novo Testamento'}
          </span>
          <span className="introducao-meta-sep" aria-hidden="true">·</span>
          <span className="introducao-abbrev">{intro.abbrev}</span>
        </div>
        {/* A narração abre com "título canônico. título da introdução." — cada título
            acende com brilho dourado e leve aumento quando falado (sem sublinhado de palavra). */}
        <h1 className={`introducao-titulo-canonico${cabecalhoCanonicoFalando ? ' heading-speaking' : ''}`}>
          {intro.titulo_canonico}
        </h1>
        <p className={`introducao-subtitulo-obra${cabecalhoSubtituloFalando ? ' heading-speaking' : ''}`}>
          {intro.titulo_introducao}
        </p>
      </header>

      {/* Player de Narração em Áudio */}
      <section className="introducao-player-secao" aria-label="Narração em áudio">
        {audioDisponivel === true && (
          <div className={`introducao-player-card ${tocando ? 'player-tocando' : ''}`}>
            <div className="introducao-player-estado">
              <span className="narracao-doca-chama" aria-hidden="true" />
              <span className="introducao-player-tag">
                {tocando ? 'Narrando Introdução' : 'Narração em Áudio'}
              </span>
              {secaoAtivaId && (
                <span className="introducao-player-alvo">
                  {intro.secoes.find((s) => s.id === secaoAtivaId)?.subtitulo}
                </span>
              )}
              <span className="introducao-player-tempo" aria-live="off">
                <span>{formatarTempo(tempoExibido)}</span>
                <span className="introducao-tempo-sep">/</span>
                <span>{formatarTempo(duracao)}</span>
              </span>
            </div>

            {/* Barra de Progresso */}
            <input
              type="range"
              className="narracao-doca-barra introducao-player-barra"
              aria-label="Posição do áudio"
              min={0}
              max={duracao > 0 ? duracao : 100}
              step={0.1}
              value={tempoExibido}
              style={{ '--pct': `${pct}%` } as React.CSSProperties}
              onMouseDown={() => setArrastando(true)}
              onTouchStart={() => setArrastando(true)}
              onInput={(e) => mudarSeek(Number(e.currentTarget.value))}
              onChange={(e) => aplicarSeek(Number(e.currentTarget.value))}
            />

            {/* Controles */}
            <div className="introducao-player-controles">
              <button
                type="button"
                className="narracao-doca-btn narracao-doca-salto"
                aria-label="Voltar 10 segundos"
                title="Voltar 10s"
                onClick={() => saltar(-10)}
              >
                <IconeSalto direcao="tras" />
              </button>

              <button
                type="button"
                className="narracao-doca-btn narracao-doca-play"
                aria-label={tocando ? 'Pausar narração' : 'Tocar narração'}
                title={tocando ? 'Pausar' : 'Tocar'}
                onClick={alternarPlay}
              >
                {tocando ? <IconePausa /> : <IconePlay />}
              </button>

              <button
                type="button"
                className="narracao-doca-btn narracao-doca-salto"
                aria-label="Avançar 10 segundos"
                title="Avançar 10s"
                onClick={() => saltar(10)}
              >
                <IconeSalto direcao="frente" />
              </button>

              <button
                type="button"
                className="narracao-doca-btn narracao-doca-trilha"
                aria-pressed={trilha}
                aria-label={trilha ? 'Desligar música de fundo' : 'Ligar música de fundo'}
                title={trilha ? 'Música de fundo ligada' : 'Música de fundo desligada'}
                onClick={() => {
                  const novo = !trilha
                  setTrilha(novo)
                  setTrilhaLigada(novo)
                }}
              >
                <IconeMusica ligada={trilha} />
              </button>
            </div>
          </div>
        )}

        {audioDisponivel === false && (
          <div className="introducao-sem-audio">
            <span className="introducao-sem-audio-icone" aria-hidden="true">
              <IconeFones size={20} />
            </span>
            <p className="muted">Narração em áudio desta introdução em breve.</p>
          </div>
        )}
      </section>

      {/* Os 4 Blocos da Introdução */}
      <main className="introducao-corpo">
        {intro.secoes.map((secao: SecaoIntroducao) => {
          const ativa = secaoAtivaId === secao.id
          const tksTitulo = tokens(secao.subtitulo)
          const tksTexto = tokens(secao.texto)
          const nTitulo = tksTitulo.length
          // O título ganha brilho dourado e leve aumento enquanto falado; depois a luz passa para o corpo.
          const tituloFalando = ativa && (palavraAtiva === null || palavraAtiva < nTitulo)
          const textoFalando = ativa && palavraAtiva !== null && palavraAtiva >= nTitulo
          const palavraAtivaCorpo = textoFalando ? palavraAtiva - nTitulo : null
          return (
            <section
              key={secao.id}
              id={`secao-${secao.id}`}
              className={`introducao-estrofe${ativa ? ' secao-ativa' : ''}`}
              data-secao-id={secao.id}
              data-fala-id={secao.id}
            >
              <h2 className={`introducao-estrofe-titulo${tituloFalando ? ' heading-speaking' : ''}`}>
                <button
                  type="button"
                  className="introducao-estrofe-titulo-btn"
                  onClick={() => pularParaSecao(secao.id)}
                  title="Ouvir a partir daqui"
                >
                  {secao.subtitulo}
                </button>
              </h2>
              <p className={`prose introducao-estrofe-texto${textoFalando ? ' prose-speaking' : ''}`}>
                {tksTexto.map((tk, k) => (
                  <span
                    key={k}
                    data-w={k}
                    className={textoFalando && palavraAtivaCorpo === k ? 'word-speaking' : undefined}
                  >
                    {tk}
                    {k < tksTexto.length - 1 ? ' ' : ''}
                  </span>
                ))}
              </p>
            </section>
          )
        })}
      </main>

      {/* Rodapé e CTA de Leitura */}
      <footer className="introducao-rodape">
        <div className="introducao-rodape-card">
          <div className="introducao-rodape-icone" aria-hidden="true">
            <IconeLivroAberto size={28} />
          </div>
          <h3 className="introducao-rodape-titulo">Iniciar Leitura do Livro</h3>
          <p className="introducao-rodape-sub">
            Mergulhe no texto bíblico a partir do Capítulo 1, com estrutura devocional e referências.
          </p>
          <Link
            to={linkCap1}
            className="cta introducao-cta-grande"
            aria-label={`Iniciar Leitura de ${intro.livro} no Capítulo 1`}
          >
            <IconeLivroAberto size={20} />
            <span>Iniciar Leitura (Capítulo 1)</span>
          </Link>
        </div>

        <div className="introducao-rodape-voltar">
          <Link to={rotaExplorar} className="ghost">
            <IconeVoltar size={18} />
            <span>Voltar ao Explorar</span>
          </Link>
        </div>
      </footer>
    </article>
  )
}
