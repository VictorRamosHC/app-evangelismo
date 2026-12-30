# Evangelismo — ADB Nova Suíça

Aplicativo simples para registrar contatos de evangelismo diretamente no celular, sem login e funcionando sem internet após a primeira abertura.

## Instalar no celular

- **Android (Chrome):** abra o endereço do app, toque no menu (⋮) e selecione **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** abra o endereço do app, toque no botão **Compartilhar** e escolha **Adicionar à Tela de Início**.

## Configurar

1. Abra o app e toque na aba **Ajustes**.
2. Preencha **Seu nome (evangelista)**.
3. Preencha **WhatsApp de destino** (DDD + número que receberá as mensagens).
4. Toque em **Salvar ajustes**.

Nenhum número de telefone fica gravado no código. Todas as configurações e contatos ficam apenas no aparelho.

## Testar sem internet

1. Abra o app uma primeira vez com internet para carregar todos os arquivos.
2. Ative o **Modo Avião** (ou desligue Wi-Fi e dados móveis).
3. Feche e abra o app novamente: ele deve abrir normalmente e exibir o aviso **Sem internet — salvando no aparelho**.
4. Cadastre um contato de teste na aba **Novo** e recarregue a página: o contato continuará listado em **Pendentes**.
5. Ao tocar em **Enviar** (individual ou **Enviar em lote**), o WhatsApp abre com a mensagem pronta e guarda o envio na fila até a internet voltar. O contato só sai de **Pendentes** quando você confirmar manualmente.

## Por que usamos `localStorage`

Os dados salvos são apenas texto curto (contatos pendentes, histórico de enviados e ajustes do aparelho). O `localStorage` oferece gravação síncrona, leve, sem dependências externas e confiável offline em navegadores móveis, com tratamento de erro para leitura/escrita.

## Logo e ícones oficiais

O aplicativo utiliza o **logo oficial da ADB Nova Suíça** enviado pelo usuário, em azul-marinho `#003661` e branco `#FFFFFF`, sem neon e sem halo:

- `icons/logo.png` — logo exibido no cabeçalho (`256×256`)
- `icons/icon-192.png` — ícone `192×192`
- `icons/icon-512.png` — ícone `512×512`
- `icons/icon-512-maskable.png` — ícone `512×512` com margem de segurança para Android (`maskable`)
- `icons/apple-touch-icon.png` — ícone para tela inicial do iPhone (`180×180`)
- `icons/favicon-32.png` — favicon do navegador (`32×32`)

## Nota sobre origem do repositório

O repositório original `conect-church` (onde ficariam `docs/GOAL_ADB_NOVA_SUICA.md` e `.agents/rules/`) não estava acessível neste ambiente. Conforme instrução do usuário, este app foi entregue em `VictorRamosHC/app-evangelismo` mantendo o caminho `apps/evangelismo/`.
