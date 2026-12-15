---
name: agy-contas
description: Gerencia N contas Google/perfis isolados do Antigravity CLI (agyp, agy-add, agy-snapshot, agy-accounts, agy-relogin, agy-server) em máquina multi-dev compartilhada, gravando histórico de sessões em sessions.json, renderizando USAGE.html via servidor HTTP local e snapshot de cotas em SNAPSHOT.md.
---

# agy-contas

Sistema centralizado em `/Volumes/SSD 2TB SD/dev/agy-usage/`:
- **`agy-profiles.zsh`**: Funções de shell, chaveamento com keychain isolado no macOS e hooks de log.
- **`agy-usage-helper.py`**: Telemetria, leitura de e-mails, cotas (5h e semanal para Google e Claude), servidor HTTP local e gerador do dashboard HTML.
- **`sessions.json`**: Histórico estruturado contínuo de cada sessão com Tipo (Google/Claude), % 5h, % Semanal e detalhes de execução.
- **`SNAPSHOT.md`**: Tabela atualizada com o estado de cada conta: E-mail, Google 5h, Google Semanal, Claude 5h, Claude Semanal e Status.
- **`USAGE.html`**: Dashboard interativo completo servido localmente em `http://localhost:8970` com auto-refresh a cada 15s e botões interativos (Atualizar Cotas, Ativar Janela).
- **`cron.log`**: Log das atualizações automáticas periódicas.

---

## Comandos do Desenvolvedor

| Comando | Descrição |
|---|---|
| `agyp <N\|nome>` | Inicia o Antigravity na conta especificada (ex: `agyp 1`, `agyp 2`, `agyp 3`). Ao sair, grava no log e atualiza `USAGE.html`. |
| `agy-add <N\|nome>` | Cria uma conta nova (`~/.antigravity-profiles/conta<N>`). No 1º `agyp`, faz login no navegador. |
| `agy-remove <N\|nome>` | Exclui permanentemente o perfil, keychain isolada e credenciais locais do dev. |
| `agy-usage` | Abre o dashboard interativo em `http://localhost:8970` no navegador (use `-t` ou `N` para ver sessões no terminal). |
| `agy-server [start\|stop\|status]` | Gerencia o servidor HTTP local em segundo plano (daemon na porta 8970). |
| `agy-dashboard` | Alias para `agy-server` (abre dashboard web interativo). |
| `agy-recommend` | Exibe a ordem de prioridade de uso das contas (otimizador de janelas) para direcionar devs ou scripts. |
| `agy-activate <N\|nome>` | Dispara um prompt rápido para abrir o relógio de 5 horas de uma conta ociosa (100%). |
| `agy-snapshot` | Exibe a tabela de snapshot atual de todas as contas no terminal e atualiza `USAGE.html`. |
| `agy-cron-status` | Exibe o status do cron (LaunchAgent do macOS) e as últimas execuções. |
| `agy-cron-install [M]` | Ativa o cron em segundo plano para atualizar cotas a cada M minutos (padrão: 30m). |
| `agy-cron-uninstall` | Desativa e remove o cron do macOS. |
| `agy-relogin <N\|nome>` | Remove o token e a senha do keychain para refazer o login Google da conta. |

---

## Como os Logs e Snapshots São Gerados (3 Fontes Automáticas)

1. **Sessões Interativas do Dev (`agyp`)**:
   - Cada vez que você ou outro dev abre um terminal com `agyp <N>` e encerra o trabalho, o hook do `_run_agy_profile` grava imediatamente o início, fim, duração, projeto, exit code e as cotas finais no `sessions.json` e re-renderiza `USAGE.html`.

2. **Orquestrador Autônomo de Cifras (`coldigom`)**:
   - Cada rodada executada pelo `orquestrador_cifras_contas.py` é automaticamente registrada com a duração real, cota consumida e resultado (`SUCCESS`, `RATE_LIMIT_5H`, `WEEKLY_LIMIT`) e atualiza o dashboard em tempo real.

3. **Cron / Background Daemon (`LaunchAgent` nativo do macOS)**:
   - Roda periodicamente a cada 30 minutos em segundo plano (mesmo sem terminal aberto), consultando as cotas de todas as contas cadastradas e atualizando `SNAPSHOT.md` e `USAGE.html`.

---

## Identificação de Desenvolvedor no Log

Como a máquina macOS é compartilhada por vários devs sob o mesmo usuário do sistema, cada dev pode definir seu nome antes de trabalhar:

```bash
export AGY_DEV="seu_nome"
```

O log em `sessions.json` e no dashboard registrará esse nome na coluna `Dev`.
